import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
import { createDatabase } from "../../src/db/client";
import { publicationStore } from "../../src/lib/publication/store";
import {
  concertContract,
  emptyConcert,
  concertCollections,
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
test("concert classification follows the final Stockholm calendar day across DST without a publication", () => {
  const concert = {
    ...emptyConcert("test"),
    performances: [
      { date: "2027-03-28T00:30:00Z" },
      { date: "2027-03-28T20:30:00Z" },
    ],
  };
  expect(
    concertCollections([concert], new Date("2027-03-28T21:59:59Z")).upcoming,
  ).toHaveLength(1);
  expect(
    concertCollections([concert], new Date("2027-03-28T22:00:00Z")).archive,
  ).toHaveLength(1);
});

test("next remaining performance orders upcoming concerts; archive fallback never promotes past concerts", () => {
  const ongoing = {
    ...emptyConcert("ongoing"),
    performances: [
      { date: "2027-03-01T18:00:00+01:00" },
      { date: "2027-04-04T18:00:00+02:00" },
    ],
  };
  const sooner = {
    ...emptyConcert("sooner"),
    performances: [{ date: "2027-04-02T18:00:00+02:00" }],
  };
  const past = {
    ...emptyConcert("past"),
    performances: [{ date: "2027-03-20T18:00:00+01:00" }],
  };
  const current = concertCollections(
    [ongoing, past, sooner],
    new Date("2027-04-01T12:00:00Z"),
  );
  expect(current.upcoming.map((value) => value.slug)).toEqual([
    "sooner",
    "ongoing",
  ]);
  expect(current.archive.map((value) => value.slug)).toEqual(["past"]);
  expect(
    concertCollections([past], new Date("2027-04-01T12:00:00Z")).featured,
  ).toBeNull();
  const autumn = {
    ...emptyConcert("autumn"),
    performances: [{ date: "2027-10-31T23:30:00+01:00" }],
  };
  expect(
    concertCollections([autumn], new Date("2027-10-31T22:59:59Z")).upcoming,
  ).toHaveLength(1);
  expect(
    concertCollections([autumn], new Date("2027-10-31T23:00:00Z")).archive,
  ).toHaveLength(1);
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
