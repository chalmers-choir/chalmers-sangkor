import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
import { createDatabase } from "../../src/db/client";
import { publicationStore } from "../../src/lib/publication/store";
import {
  concertContract,
  emptyConcert,
} from "../../src/features/concerts/contract";
requireDisposableDatabase();
test("incomplete independent concert drafts can be saved, publication requires readiness, hide/show preserves the published snapshot", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const store = publicationStore(connection.db, "concert", concertContract);
  const id = `concert:${crypto.randomUUID()}`;
  try {
    await store.import(id, emptyConcert(id.replace(":", "-")), false, [
      "/",
      "/konserter/",
    ]);
    let state = await store.read(id);
    state = await store.save(id, state.version, {
      ...state.working,
      title: "Ny konsert",
      performingChoirs: ["kk", "dk"],
    });
    await expect(store.publish(id, state.version)).rejects.toThrow();
    expect(await store.published(id)).toBeNull();
    state = await store.save(id, state.version, {
      ...state.working,
      description: "Kort text",
      longDescription: "Lång text",
      venue: "Aulan",
      address: "Gatan 1",
      ticketUrl: "",
      performances: [{ date: "2027-03-28T18:00:00+02:00" }],
      prices: [{ label: "Alla", price: "Gratis" }],
    });
    state = await store.publish(id, state.version);
    state = await store.save(id, state.version, {
      ...state.working,
      title: "Opublicerat namn",
    });
    state = await store.visibility(id, state.version, true);
    expect(await store.published(id)).toBeNull();
    expect(state.current?.title).toBe("Ny konsert");
    expect(state.current?.performingChoirs).toEqual(["dk", "kk"]);
    await expect(
      store.visibility(id, state.version - 1, false),
    ).rejects.toThrow("ändrats");
    state = await store.visibility(id, state.version, false);
    expect((await store.published(id))?.title).toBe("Ny konsert");
    expect(state.working.title).toBe("Opublicerat namn");
    expect((await store.list()).some((entry) => entry.id === id)).toBe(true);
    state = await store.visibility(id, state.version, true);
    state = await store.publish(id, state.version);
    expect(state.hidden).toBe(true);
    expect(await store.published(id)).toBeNull();
    expect(state.current?.title).toBe("Opublicerat namn");
    state = await store.visibility(id, state.version, false);
    expect((await store.published(id))?.title).toBe("Opublicerat namn");
    await store.visibility(id, state.version, true);
  } finally {
    await connection.close();
  }
});
test("choir selection is optional for legacy concerts and rejects invalid values", () => {
  const legacy = { ...emptyConcert("legacy"), performingChoirs: undefined };
  expect(concertContract.parse(legacy).performingChoirs).toEqual([]);
  expect(() =>
    concertContract.parse({ ...legacy, performingChoirs: ["other"] }),
  ).toThrow();
  expect(() =>
    concertContract.parse({ ...legacy, performingChoirs: ["kk", "kk"] }),
  ).toThrow();
});
