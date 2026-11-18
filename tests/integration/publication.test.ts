import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
import { createDatabase } from "../../src/db/client";
import { settlePublication } from "../../src/lib/publication/recovery";
import { publicationStore } from "../../src/lib/publication/store";
requireDisposableDatabase();
test("independent publications preserve a working draft and reject stale saves", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const contract = {
    parse(value: unknown) {
      if (typeof value !== "string" || !value)
        throw new Error("Invalid content");
      return value;
    },
    async validateReferences(value: string) {
      if (value === "missing-image") throw new Error("Missing reference");
    },
  };
  const store = publicationStore(connection.db, "test", contract);
  const id = crypto.randomUUID();
  const other = crypto.randomUUID();
  try {
    await store.import(id, "A", true, ["/"]);
    await store.import(other, "Private other", false, ["/"]);
    let state = await store.read(id);
    state = await store.save(id, state.version, "B");
    expect(await store.published(id)).toBe("A");
    await expect(store.save(id, state.version - 1, "stale")).rejects.toThrow(
      "ändrats",
    );
    state = await store.publish(id, state.version);
    expect(state.current).toBe("B");
    expect(await store.published(other)).toBeNull();
    state = await store.save(id, state.version, "C");
    expect(state.current).toBe("B");
    expect(state.working).toBe("C");
    const before = state.version;
    await expect(
      store.refresh(id, async () => {
        throw new Error("cache unavailable");
      }),
    ).rejects.toThrow("cache unavailable");
    state = await store.read(id);
    expect(state.refreshPending).toBe(true);
    expect(state.version).toBe(before);
    await store.refresh(id, async () => {});
    await store.refresh(id, async () => {});
    state = await store.read(id);
    expect(state.refreshPending).toBe(false);
    expect(state.current).toBe("B");
    expect(state.version).toBe(before);
    await expect(
      store.save(id, state.version, "missing-image"),
    ).rejects.toThrow("Missing reference");
    expect((await store.read(id)).current).toBe("B");
  } finally {
    await connection.close();
  }
});

test("publication rechecks references atomically, resolves concurrent writers and recovers pending refresh after restart", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  let missing = false;
  const contract = {
    parse(value: unknown) {
      if (typeof value !== "string") throw new Error("Invalid");
      return value;
    },
    async validateReferences(value: string) {
      if (missing && value === "B") throw new Error("Reference disappeared");
    },
  };
  const store = publicationStore(connection.db, "test", contract);
  const id = crypto.randomUUID();
  try {
    await store.import(id, "A", true, ["/"]);
    await store.import(id, "Must not overwrite edited content", true, ["/"]);
    let state = await store.read(id);
    expect(state.current).toBe("A");
    state = await store.save(id, state.version, "B");
    missing = true;
    await expect(store.publish(id, state.version)).rejects.toThrow(
      "Reference disappeared",
    );
    expect(await store.read(id)).toEqual(state);
    missing = false;
    const results = await Promise.allSettled([
      store.publish(id, state.version),
      store.publish(id, state.version),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    state = await store.read(id);
    expect(state.current).toBe("B");
    expect(state.refreshPending).toBe(true);
  } finally {
    await connection.close();
  }
  const restarted = createDatabase(process.env.DATABASE_URL!);
  try {
    const recovered = publicationStore(restarted.db, "test", contract);
    expect((await recovered.read(id)).refreshPending).toBe(true);
    await recovered.refresh(id, async (paths) => {
      expect(paths).toEqual(["/"]);
    });
    expect((await recovered.read(id)).refreshPending).toBe(false);
  } finally {
    await restarted.close();
  }
});

test("publication recovery distinguishes failed writes, pending refresh and unknown final state", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const contract = {
    parse: String,
    async validateReferences() {},
  };
  const store = publicationStore(connection.db, "test", contract);
  const id = crypto.randomUUID();
  const paths = ["/", "/konserter/"];
  let publishedVersion: number;
  try {
    await store.import(id, "A", true, paths);
    const saved = await store.save(id, 1, "B");
    const invalidate = async () => {
      throw new Error("Invalidation rejected.");
    };
    await expect(
      settlePublication(store, id, invalidate, () => store.publish(id, 1)),
    ).rejects.toThrow("ändrats");
    expect(await store.read(id)).toEqual(saved);

    const pending = await settlePublication(store, id, invalidate, () =>
      store.publish(id, saved.version),
    );
    expect(pending).toMatchObject({
      refreshStatus: "pending",
      state: { current: "B", version: saved.version + 1, refreshPending: true },
    });
    const next = await store.save(id, saved.version + 1, "C");
    publishedVersion = next.version + 1;
    const unreadable = {
      refresh: store.refresh,
      async read(): Promise<Awaited<ReturnType<typeof store.read>>> {
        throw new Error("Final read unavailable.");
      },
    };
    await expect(
      settlePublication(unreadable, id, invalidate, () =>
        store.publish(id, next.version),
      ),
    ).resolves.toEqual({ refreshStatus: "unknown" });
  } finally {
    await connection.close();
  }

  const restarted = createDatabase(process.env.DATABASE_URL!);
  try {
    const recovered = publicationStore(restarted.db, "test", contract);
    let calls = 0;
    const invalidate = async (affected: string[]) => {
      calls++;
      expect(affected).toEqual(paths);
    };
    const outcome = await settlePublication(recovered, id, invalidate);
    expect(outcome).toMatchObject({
      refreshStatus: "clear",
      state: { current: "C", version: publishedVersion, refreshPending: false },
    });
    expect(await settlePublication(recovered, id, invalidate)).toEqual(outcome);
    expect(calls).toBe(1);
  } finally {
    await restarted.close();
  }
});

test("publication recovery reports the latest pending revision during overlapping attempts", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const store = publicationStore(connection.db, "test", {
    parse: String,
    async validateReferences() {},
  });
  const id = crypto.randomUUID();
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  try {
    await store.import(id, "A", true, ["/"]);
    const saved = await store.save(id, 1, "B");
    const earlier = settlePublication(
      store,
      id,
      async () => {
        entered.resolve();
        await release.promise;
      },
      () => store.publish(id, saved.version),
    );
    await Promise.race([entered.promise, earlier]);
    let newer;
    try {
      const next = await store.save(id, saved.version + 1, "C");
      newer = await store.publish(id, next.version);
    } finally {
      release.resolve();
    }
    expect(await earlier).toEqual({ refreshStatus: "pending", state: newer });

    const settled = await settlePublication(store, id, async () => {
      await settlePublication(store, id, async () => {});
      throw new Error("This attempt failed after the other one succeeded.");
    });
    expect(settled).toMatchObject({
      refreshStatus: "clear",
      state: { version: newer.version, refreshPending: false },
    });
  } finally {
    await connection.close();
  }
});
