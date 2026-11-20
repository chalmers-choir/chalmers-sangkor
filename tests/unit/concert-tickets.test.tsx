import { expect, test, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
mock.module("../../src/features/media/PublishedImage", () => ({
  PublishedImage: () => null,
}));

const { ConcertDetail } =
  await import("../../src/features/concerts/ConcertDetail");

import {
  concertContract,
  emptyConcert,
} from "../../src/features/concerts/contract";

const concert = {
  ...emptyConcert("test"),
  title: "Konsert",
  description: "Beskrivning",
  longDescription: "Om konserten",
  venue: "Aulan",
  address: "Gatan",
  performances: [{ date: "2000-01-01T18:00:00+01:00" }],
};

test("ticket information is optional and free admission is explicit", () => {
  expect(() => concertContract.validatePublication!(concert)).not.toThrow();
  expect(concertContract.parse({ ...concert, isFree: true }).isFree).toBe(true);
  expect(concertContract.parse(concert).isFree).toBe(false);
});

test("historical concerts never render ticket prices or booking information", () => {
  const html = renderToStaticMarkup(
    <ConcertDetail
      isPast
      content={{
        ...concert,
        prices: [{ label: "Ordinarie", price: "200 kr" }],
        paymentNote: "Swish",
        ticketUrl: "https://example.com",
      }}
    />,
  );
  expect(html).not.toContain("Praktisk information");
  expect(html).not.toContain("Välj föreställning");
  expect(html).not.toContain("Hitta hit");
  expect(html).toContain("Om konserten");
  expect(html).not.toContain("200 kr");
  expect(html).not.toContain("Swish");
  expect(html).not.toContain("https://example.com");
});

test("upcoming admission is shown only when supplied", () => {
  const unknown = renderToStaticMarkup(<ConcertDetail content={concert} />);
  expect(unknown).toContain("Praktisk information");
  expect(unknown).not.toContain("Fri entré");
  expect(unknown).not.toContain(">Biljetter</h3>");
  const free = renderToStaticMarkup(
    <ConcertDetail
      content={{
        ...concert,
        isFree: true,
        prices: [{ label: "Ordinarie", price: "200 kr" }],
      }}
    />,
  );
  expect(free).toContain("Fri entré");
  expect(free).not.toContain("200 kr");
  const historicalFree = renderToStaticMarkup(
    <ConcertDetail isPast content={{ ...concert, isFree: true }} />,
  );
  expect(historicalFree).not.toContain("Fri entré");
});

test("legacy records without admission fields default to unknown", () => {
  const legacy: Record<string, unknown> = { ...concert };
  for (const key of ["isFree", "ticketUrl", "paymentNote", "prices"])
    delete legacy[key];
  const parsed = concertContract.parse(legacy);
  expect(parsed.isFree).toBe(false);
  expect(parsed.prices).toEqual([]);
  expect(() => concertContract.parse({ ...legacy, isFree: "yes" })).toThrow();
});
