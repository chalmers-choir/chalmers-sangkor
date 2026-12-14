import { expect, test, mock } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
mock.module("../../src/features/media/PublishedImage", () => ({
  // A plain image so the rendered markup shows what would be displayed.
  PublishedImage: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

const { ConcertDetail } =
  await import("../../src/features/concerts/ConcertDetail");
const { ConcertFeature } =
  await import("../../src/features/concerts/ConcertFeature");

import {
  concertContract,
  emptyConcert,
} from "../../src/features/concerts/contract";
import { parseBookieFeed } from "../../src/features/concerts/feed";
import { freeConcert, ticketedConcert } from "../support/bookie-fixtures";

const bookie = "https://bookie.example.test";
const [ticketed] = parseBookieFeed([ticketedConcert(bookie)]);
const [free] = parseBookieFeed([freeConcert()]);
const bookingLink = `href="${bookie}/events/julkonsert-2026"`;

test("a ticketed Concert links to Bookie and lists online and door prices", () => {
  const html = renderToStaticMarkup(<ConcertDetail concert={ticketed} />);

  expect(html).toContain(bookingLink);
  expect(html).toContain("Köp biljetter");
  expect(html).toContain("Ordinarie");
  expect(html).toContain("180 kr i dörren");
  expect(html).toContain("Swish");
  expect(html).not.toContain("Fri entré");
  expect(html).toContain('alt="Kören på scen i Vasaaulan."');
  expect(html).toContain("Foto: CFFC, Hannah Oliv");
});

test("a Free-entry Concert shows Fri entré and no ticket link", () => {
  const detail = renderToStaticMarkup(<ConcertDetail concert={free} />);
  const feature = renderToStaticMarkup(<ConcertFeature concert={free} />);

  for (const html of [detail, feature]) {
    expect(html).not.toContain("Köp biljetter");
    expect(html).toContain("Fri entré");
  }
});

test("each Location of a Concert is listed", () => {
  const html = renderToStaticMarkup(<ConcertDetail concert={free} />);

  expect(html).toContain("Vasaaulan");
  expect(html).toContain("Göteborgs domkyrka");
  expect(html).toContain("Kyrkogatan 28");
});

test("a Concert without an image renders without a photo", () => {
  const html = renderToStaticMarkup(<ConcertDetail concert={free} />);

  expect(html).not.toContain("<img");
  expect(html).not.toContain("Foto:");
});

test("archived Concerts never render ticket prices or booking information", () => {
  const html = renderToStaticMarkup(
    <ConcertDetail isPast concert={ticketed} />,
  );

  expect(html).not.toContain("Praktisk information");
  expect(html).not.toContain("Välj föreställning");
  expect(html).toContain("Om konserten");
  expect(html).not.toContain("Ordinarie");
  expect(html).not.toContain("Swish");
  expect(html).not.toContain(bookingLink);
});

test("the Concert body is split into paragraphs", () => {
  const html = renderToStaticMarkup(<ConcertDetail concert={ticketed} />);

  expect(html).toContain("<p>Chalmers Sångkör samlar alla tre körerna.</p>");
  expect(html).toContain("<p>Konserten leds av Mathias Harms.</p>");
});

// The concert admin stays until liamcco/chalmers-sangkor#25 removes it.
const legacy = {
  ...emptyConcert("test"),
  title: "Konsert",
  description: "Beskrivning",
  longDescription: "Om konserten",
  venue: "Aulan",
  address: "Gatan",
  performances: [{ date: "2000-01-01T18:00:00+01:00" }],
};

test("admin concert drafts keep optional ticket information", () => {
  expect(() => concertContract.validatePublication!(legacy)).not.toThrow();
  expect(concertContract.parse({ ...legacy, isFree: true }).isFree).toBe(true);
  expect(() => concertContract.parse({ ...legacy, isFree: "yes" })).toThrow();
});
