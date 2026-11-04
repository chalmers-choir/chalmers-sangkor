import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
import { createDatabase } from "../../src/db/client";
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
    expect(state.previous).toBe("A");
    expect(await store.published(other)).toBeNull();
    state = await store.save(id, state.version, "C");
    state = await store.restore(id, state.version);
    expect(state.current).toBe("A");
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
    expect(state.current).toBe("A");
    expect(state.version).toBe(before);
    await expect(
      store.save(id, state.version, "missing-image"),
    ).rejects.toThrow("Missing reference");
    expect((await store.read(id)).current).toBe("A");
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
    expect(state.previous).toBe("A");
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
