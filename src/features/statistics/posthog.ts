import { z } from "zod";

import { periods, type Period } from "./periods";

type Settings = {
  /** Where PostHog answers queries, which is not the host that receives visits. */
  apiOrigin: string;
  projectId: string;
  apiKey: string;
  /** Environments can share a PostHog project, so every query asks for this site's host only. */
  siteHost: string;
};

/** Null until both the visits and the key that reads them are set up. */
export function posthogSettings(
  env: Record<string, string | undefined>,
  origin: string | undefined,
): Settings | null {
  const ingestion = URL.parse(env.NEXT_PUBLIC_POSTHOG_HOST ?? "");
  const site = URL.parse(origin ?? "");
  const projectId = env.POSTHOG_PROJECT_ID;
  const apiKey = env.POSTHOG_API_KEY;
  if (!env.NEXT_PUBLIC_POSTHOG_KEY || !ingestion || !site) return null;
  if (!projectId || !apiKey) return null;
  // It becomes part of the queries.
  if (!/^[a-z0-9.:-]+$/.test(site.host)) return null;

  return {
    // eu.i.posthog.com receives visits, eu.posthog.com answers queries.
    apiOrigin: ingestion.origin.replace(".i.posthog.com", ".posthog.com"),
    projectId,
    apiKey,
    siteHost: site.host,
  };
}

const count = z.number().int().nonnegative();
const day = z.iso.date();

/** `YYYY-MM-DD` as the choir counts days, wherever the server runs. */
function stockholmDate(now: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
  }).format(now);
}

function addDays(date: string, days: number) {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

const localDay = "toDate(toTimeZone(timestamp, 'Europe/Stockholm'))";
// PostHog gives a visitor a new ID each day, so this counts each person once a day.
const visitors = "count(DISTINCT distinct_id)";

export type Statistics = Awaited<ReturnType<typeof readStatistics>>;

/** Reads the totals for a period that ends today. Throws when PostHog fails or answers oddly. */
export async function readStatistics(
  settings: Settings,
  period: Period,
  now = new Date(),
) {
  const { days } = periods[period];
  const first = addDays(stockholmDate(now), 1 - days);

  /** The interval only narrows what PostHog reads. The date is the exact start. */
  function since(start: string, length: number) {
    return `properties.$host = '${settings.siteHost}'
      AND timestamp >= now() - INTERVAL ${length + 1} DAY
      AND ${localDay} >= toDate('${start}')`;
  }
  const inPeriod = since(first, days);

  async function query<Row extends z.ZodType>(
    name: string,
    row: Row,
    sql: string,
  ) {
    const response = await fetch(
      new URL(
        `/api/projects/${encodeURIComponent(settings.projectId)}/query/`,
        settings.apiOrigin,
      ),
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${settings.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          name: `website ${name}`,
          query: { kind: "HogQLQuery", query: sql },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!response.ok)
      throw new Error(`PostHog answered ${response.status} to ${name}.`);

    return z.object({ results: z.array(row) }).parse(await response.json())
      .results;
  }

  // PostHog runs three queries at a time and queues the rest.
  const [byDay, byPath, bySource, byDevice, byClick] = await Promise.all([
    // Twice the period, to compare it with the one before.
    query(
      "days",
      z.tuple([day, count, count]),
      `SELECT toString(${localDay}) AS day, ${visitors}, count()
      FROM events WHERE event = '$pageview' AND ${since(addDays(first, -days), days * 2)}
      GROUP BY day ORDER BY day LIMIT 1000`,
    ),
    query(
      "pages",
      z.tuple([z.string(), count, count]),
      `SELECT properties.$pathname AS path, ${visitors}, count() AS views
      FROM events WHERE event = '$pageview' AND ${inPeriod}
      GROUP BY path ORDER BY views DESC LIMIT 1000`,
    ),
    query(
      "sources",
      z.tuple([z.string(), count]),
      `SELECT coalesce(properties.$referring_domain, '$direct') AS source, ${visitors} AS visitors
      FROM events WHERE event = '$pageview' AND ${inPeriod}
      GROUP BY source ORDER BY visitors DESC LIMIT 11`,
    ),
    query(
      "devices",
      z.tuple([z.string(), count]),
      `SELECT coalesce(properties.$device_type, 'Unknown') AS device, ${visitors} AS visitors
      FROM events WHERE event = '$pageview' AND ${inPeriod}
      GROUP BY device ORDER BY visitors DESC LIMIT 10`,
    ),
    query(
      "clicks",
      z.tuple([z.string(), z.string(), z.string(), count]),
      `SELECT event, coalesce(properties.concert_slug, '') AS slug, coalesce(properties.placement, '') AS placement, count()
      FROM events WHERE event IN ('ticket_link_clicked', 'recruitment_link_clicked', 'booking_email_clicked') AND ${inPeriod}
      GROUP BY event, slug, placement LIMIT 1000`,
    ),
  ]);

  const counted = new Map(byDay.map(([date, ...counts]) => [date, counts]));
  const allDays = Array.from({ length: days * 2 }, (_, at) => {
    const date = addDays(first, at - days);
    const [dayVisitors = 0, views = 0] = counted.get(date) ?? [];
    return { date, visitors: dayVisitors, views };
  });
  const pages = byPath.map(([pagePath, pageVisitors, views]) => ({
    path: pagePath,
    visitors: pageVisitors,
    views,
  }));

  function viewsOf(pagePath: string) {
    return pages.find((page) => page.path === pagePath)?.views ?? 0;
  }

  function clicksOn(event: string, slug = "", placement = "") {
    return byClick
      .filter(
        (row) => row[0] === event && row[1] === slug && row[2] === placement,
      )
      .reduce((sum, row) => sum + row[3], 0);
  }

  const slugs = new Set([
    ...pages.flatMap(
      (page) => /^\/konserter\/([^/]+)\/$/.exec(page.path)?.[1] ?? [],
    ),
    ...byClick.map(([, slug]) => slug).filter(Boolean),
  ]);

  return {
    current: total(allDays.slice(days)),
    previous: total(allDays.slice(0, days)),
    days: allDays.slice(days),
    pages: pages.slice(0, 10),
    // A page opened in a new tab or reloaded names the site itself.
    sources: bySource
      .filter(([source]) => source !== settings.siteHost)
      .slice(0, 10)
      .map(([source, sourceVisitors]) => ({
        source,
        visitors: sourceVisitors,
      })),
    devices: byDevice.map(([device, deviceVisitors]) => ({
      device,
      visitors: deviceVisitors,
    })),
    concerts: [...slugs]
      .map((slug) => ({
        slug,
        views: viewsOf(`/konserter/${slug}/`),
        pageClicks: clicksOn("ticket_link_clicked", slug, "detail"),
        listClicks: clicksOn("ticket_link_clicked", slug, "list"),
      }))
      .toSorted((a, b) => b.views - a.views),
    recruitment: {
      views: viewsOf("/sok-till-koren/"),
      clicks: clicksOn("recruitment_link_clicked"),
    },
    booking: {
      views: viewsOf("/kontakta-oss/"),
      clicks: clicksOn("booking_email_clicked"),
    },
  };
}

function total(days: { visitors: number; views: number }[]) {
  return {
    visitors: days.reduce((sum, { visitors }) => sum + visitors, 0),
    views: days.reduce((sum, { views }) => sum + views, 0),
  };
}
