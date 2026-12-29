import { afterAll, beforeEach, expect, test } from "bun:test";
import type { CaptureResult } from "posthog-js";
import { renderToStaticMarkup } from "react-dom/server";

import { withoutPrivateDetails } from "../../src/components/PublicAnalytics";
import { parsePeriod } from "../../src/features/statistics/periods";
import {
  posthogSettings,
  readStatistics,
} from "../../src/features/statistics/posthog";
import { StatisticsReport } from "../../src/features/statistics/StatisticsReport";

type Call = { path: string; authorization: string | null; sql: string };

const answers: Record<string, unknown[][]> = {
  days: [
    ["2026-12-10", 3, 5],
    ["2026-12-18", 10, 21],
    ["2026-12-24", 4, 9],
  ],
  pages: [
    ["/konserter/julkonsert/", 8, 12],
    ["/sok-till-koren/", 3, 4],
  ],
  sources: [
    ["$direct", 7],
    ["choir.example.test", 5],
    ["www.google.com", 2],
  ],
  devices: [["Mobile", 14]],
  clicks: [
    ["ticket_link_clicked", "julkonsert", "detail", 6],
    ["ticket_link_clicked", "julkonsert", "list", 2],
    ["recruitment_link_clicked", "", "", 1],
  ],
};
let calls: Call[] = [];
let status = 200;

const posthog = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const { name, query } = await request.json();
    calls.push({
      path: new URL(request.url).pathname,
      authorization: request.headers.get("authorization"),
      sql: query.query,
    });
    return Response.json(
      { results: answers[name.replace("website ", "")] },
      { status },
    );
  },
});
afterAll(() => posthog.stop(true));
beforeEach(() => {
  calls = [];
  status = 200;
});

const origin = "https://choir.example.test";
const env = {
  NEXT_PUBLIC_POSTHOG_KEY: "phc_token",
  NEXT_PUBLIC_POSTHOG_HOST: posthog.url.origin,
  POSTHOG_PROJECT_ID: "123",
  POSTHOG_API_KEY: "phx_key",
};
// Already the 24th in Sweden, but not in UTC.
const now = new Date("2026-12-23T23:30:00Z");

function readWeek() {
  return readStatistics(posthogSettings(env, origin)!, "week", now);
}

test("statistics need every setting, and ask PostHog's API host", () => {
  expect(
    posthogSettings(
      { ...env, NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com" },
      origin,
    )?.apiOrigin,
  ).toBe("https://eu.posthog.com");

  for (const name of Object.keys(env))
    expect(posthogSettings({ ...env, [name]: "" }, origin), name).toBeNull();
  expect(posthogSettings(env, undefined)).toBeNull();
});

test("an unknown period becomes a month", () => {
  expect(parsePeriod("year")).toBe("year");
  expect(parsePeriod("toString")).toBe("month");
  expect(parsePeriod(["week"])).toBe("month");
});

test("every query is limited to this site and the period", async () => {
  await readWeek();

  expect(calls).toHaveLength(5);
  for (const { path, authorization, sql } of calls) {
    expect(path).toBe("/api/projects/123/query/");
    expect(authorization).toBe("Bearer phx_key");
    expect(sql).toContain("properties.$host = 'choir.example.test'");
    // The days also cover the period before.
    const start = sql.includes("AS day") ? "2026-12-11" : "2026-12-18";
    expect(sql).toContain(`toDate('${start}')`);
  }
});

test("days without visits count as zero, and the period before is kept apart", async () => {
  const { days, current, previous } = await readWeek();

  expect(days.map(({ date, visitors }) => [date, visitors])).toEqual([
    ["2026-12-18", 10],
    ["2026-12-19", 0],
    ["2026-12-20", 0],
    ["2026-12-21", 0],
    ["2026-12-22", 0],
    ["2026-12-23", 0],
    ["2026-12-24", 4],
  ]);
  expect(current).toEqual({ visitors: 14, views: 30 });
  expect(previous).toEqual({ visitors: 0, views: 0 });
});

test("clicks are matched with their pages, and the site is not its own source", async () => {
  const statistics = await readWeek();

  expect(statistics.concerts).toEqual([
    { slug: "julkonsert", views: 12, pageClicks: 6, listClicks: 2 },
  ]);
  expect(statistics.recruitment).toEqual({ views: 4, clicks: 1 });
  expect(statistics.booking).toEqual({ views: 0, clicks: 0 });
  expect(statistics.sources.map(({ source }) => source)).toEqual([
    "$direct",
    "www.google.com",
  ]);
});

test("a refusal from PostHog is an error without the key in it", async () => {
  status = 403;
  const error = await readWeek().catch((reason) => reason);

  expect(error).toBeInstanceOf(Error);
  expect(error.message).toContain("403");
  expect(error.message).not.toContain("phx_key");
});

test("the report names Concerts, and works before the first visit", async () => {
  const concertTitles = new Map([["julkonsert", "Julkonsert i Domkyrkan"]]);
  const statistics = await readWeek();
  const empty = {
    ...statistics,
    days: statistics.days.map((day) => ({ ...day, visitors: 0, views: 0 })),
    pages: [],
    concerts: [],
  };

  const html = renderToStaticMarkup(
    <StatisticsReport {...{ statistics, concertTitles }} period="week" />,
  );
  expect(html).toContain("Julkonsert i Domkyrkan");
  expect(html).toContain("18 dec.: 10 besökare, 21 sidvisningar");
  expect(html).toContain("Direkt eller okänt");

  expect(
    renderToStaticMarkup(
      <StatisticsReport
        {...{ statistics: empty, concertTitles }}
        period="week"
      />,
    ),
  ).toContain("Inget att visa ännu.");
});

test("query strings and search terms never leave the browser", () => {
  const event = {
    event: "$pageview",
    properties: {
      $current_url: "https://choir.example.test/konserter/?code=secret",
      $referrer: "https://search.example.test/?q=secret",
      $referring_domain: "search.example.test",
      ph_keyword: "secret",
    },
  } as unknown as CaptureResult;

  const sent = JSON.stringify(withoutPrivateDetails(event));
  expect(sent).not.toContain("secret");
  expect(sent).toContain('"https://choir.example.test/konserter/"');
  expect(sent).toContain('"$referring_domain":"search.example.test"');
});
