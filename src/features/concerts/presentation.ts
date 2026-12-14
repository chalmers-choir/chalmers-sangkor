import type { Concert, Performance } from "./feed";
import { performanceSummary } from "./time";

const siteTimeZone = "Europe/Stockholm";

function stockholmDay(date: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: siteTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Splits Concerts into upcoming and archive. A Concert stays upcoming through
 * the Swedish calendar day of its final Performance.
 */
export function concertCollections(concerts: Concert[], now = new Date()) {
  const today = stockholmDay(now);
  const final = (concert: Concert) =>
    Date.parse(concert.performances.at(-1)!.startsAt);
  const next = (concert: Concert) => {
    const remaining = concert.performances.find(
      (show) => Date.parse(show.startsAt) >= now.getTime(),
    );
    return remaining ? Date.parse(remaining.startsAt) : final(concert);
  };
  const isUpcoming = (concert: Concert) =>
    stockholmDay(new Date(final(concert))) >= today;

  const upcoming = concerts
    .filter(isUpcoming)
    .sort((a, b) => next(a) - next(b));
  const archive = concerts
    .filter((concert) => !isUpcoming(concert))
    .sort((a, b) => final(b) - final(a));

  return { upcoming, archive, featured: upcoming[0] ?? null };
}

function formatPrice(minor: number, currency: string | null) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: currency ?? "SEK",
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

function formatShow(show: Performance) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: show.timeZone,
      ...options,
    }).format(new Date(show.startsAt));

  return {
    ...show,
    day: format({ weekday: "long", day: "numeric", month: "long" }).replace(
      /^./,
      (letter) => letter.toUpperCase(),
    ),
    time: format({ hour: "2-digit", minute: "2-digit" }).replace(":", "."),
  };
}

/** The distinct Locations of a Concert's Performances, in order. */
function distinctLocations(concert: Concert) {
  const seen = new Map<string, Performance["location"]>();
  for (const { location } of concert.performances) {
    seen.set(`${location.venue}\n${location.address}`, location);
  }
  return [...seen.values()];
}

/** The date stamp on a Concert card, such as "27–29" and "november 2026". */
function dateStamp(concert: Concert) {
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: siteTimeZone,
      ...options,
    }).format(new Date(date));
  const first = concert.performances[0].startsAt;
  const last = concert.performances.at(-1)!.startsAt;
  const firstDay = format(first, { day: "numeric" });
  const lastDay = format(last, { day: "numeric" });
  const sameMonth =
    format(first, { month: "numeric", year: "numeric" }) ===
    format(last, { month: "numeric", year: "numeric" });

  let stampDays = `${format(first, { day: "numeric", month: "short" })}–${format(last, { day: "numeric", month: "short" })}`;
  if (sameMonth) {
    stampDays = firstDay === lastDay ? firstDay : `${firstDay}–${lastDay}`;
  }

  return {
    stampDays,
    stampMonth: format(last, { month: "long", year: "numeric" }),
  };
}

export function concertPresentation(concert: Concert) {
  return {
    ...concert,
    ...dateStamp(concert),
    href: `/konserter/${concert.slug}/`,
    featureSummary: performanceSummary(
      concert.performances.map((show) => ({ date: show.startsAt })),
    ),
    locations: distinctLocations(concert),
    performances: concert.performances.map(formatShow),
    prices: concert.prices.map((price) => ({
      name: price.name,
      online: formatPrice(price.onlinePriceMinor, concert.currency),
      door:
        price.doorPriceMinor === null
          ? null
          : formatPrice(price.doorPriceMinor, concert.currency),
    })),
  };
}
