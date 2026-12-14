import type { Concert, Performance } from "./feed";

type Location = Performance["location"];

const siteTimeZone = "Europe/Stockholm";

function formatDate(
  date: string | Date,
  options: Intl.DateTimeFormatOptions,
  timeZone = siteTimeZone,
) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, ...options }).format(
    new Date(date),
  );
}

/** The Swedish calendar day, such as "2026-11-29". */
function stockholmDay(date: string | Date) {
  return formatDate(date, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

/**
 * Splits Concerts into upcoming and archive. A Concert stays upcoming through
 * the Swedish calendar day of its final Performance.
 */
export function concertCollections(concerts: Concert[], now = new Date()) {
  const today = stockholmDay(now);
  const lastStart = (concert: Concert) =>
    Date.parse(concert.performances.at(-1)!.startsAt);
  const nextStart = (concert: Concert) => {
    const remaining = concert.performances.find(
      (performance) => Date.parse(performance.startsAt) >= now.getTime(),
    );
    return remaining ? Date.parse(remaining.startsAt) : lastStart(concert);
  };
  const isUpcoming = (concert: Concert) =>
    stockholmDay(new Date(lastStart(concert))) >= today;

  const upcoming = concerts
    .filter(isUpcoming)
    .sort((a, b) => nextStart(a) - nextStart(b));
  const archive = concerts
    .filter((concert) => !isUpcoming(concert))
    .sort((a, b) => lastStart(b) - lastStart(a));

  return { upcoming, archive, featured: upcoming[0] ?? null };
}

/** Identifies a Location among a Concert's Locations. */
export function locationKey(location: Location) {
  return `${location.venue}\n${location.address}`;
}

/** "Vasaaulan · Göteborgs domkyrka" */
export function venueList(locations: Location[]) {
  return locations.map((location) => location.venue).join(" · ");
}

/** "Två föreställningar", with "under adventshelgen" when all fall on it. */
function performanceSummary(performances: Performance[]) {
  const count = performances.length;
  const number =
    ["", "En", "Två", "Tre", "Fyra", "Fem"][count] ?? String(count);
  const days = performances.map((performance) =>
    stockholmDay(performance.startsAt),
  );
  const year = Number(days[0].slice(0, 4));
  const advent = new Date(Date.UTC(year, 10, 27));
  while (advent.getUTCDay() !== 0) advent.setUTCDate(advent.getUTCDate() + 1);
  const inAdventWeekend = days.every((day) => {
    const difference =
      (advent.getTime() - Date.parse(`${day}T00:00:00Z`)) / 86400000;
    return difference >= 0 && difference <= 2;
  });
  return `${number} ${count === 1 ? "föreställning" : "föreställningar"}${inAdventWeekend ? " under adventshelgen" : ""}`;
}

function formatPrice(minor: number, currency: string) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency,
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

/** A Performance's day and time where it takes place. */
function formatPerformance(performance: Performance) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    formatDate(performance.startsAt, options, performance.timeZone);

  return {
    ...performance,
    day: format({ weekday: "long", day: "numeric", month: "long" }).replace(
      /^./,
      (letter) => letter.toUpperCase(),
    ),
    time: format({ hour: "2-digit", minute: "2-digit" }).replace(":", "."),
  };
}

/** The distinct Locations of a Concert's Performances, in order. */
function distinctLocations(concert: Concert) {
  const seen = new Map<string, Location>();
  for (const { location } of concert.performances) {
    seen.set(locationKey(location), location);
  }
  return [...seen.values()];
}

/** The date stamp on a Concert card, such as "27–29" and "november 2026". */
function dateStamp(concert: Concert) {
  const first = concert.performances[0].startsAt;
  const last = concert.performances.at(-1)!.startsAt;
  const firstDay = formatDate(first, { day: "numeric" });
  const lastDay = formatDate(last, { day: "numeric" });
  const sameMonth =
    formatDate(first, { month: "numeric", year: "numeric" }) ===
    formatDate(last, { month: "numeric", year: "numeric" });

  let stampDays = `${formatDate(first, { day: "numeric", month: "short" })}–${formatDate(last, { day: "numeric", month: "short" })}`;
  if (sameMonth) {
    stampDays = firstDay === lastDay ? firstDay : `${firstDay}–${lastDay}`;
  }

  return {
    stampDays,
    stampMonth: formatDate(last, { month: "long", year: "numeric" }),
  };
}

export function concertPresentation(concert: Concert) {
  const { currency } = concert;

  return {
    ...concert,
    ...dateStamp(concert),
    href: `/konserter/${concert.slug}/`,
    featureSummary: performanceSummary(concert.performances),
    locations: distinctLocations(concert),
    performances: concert.performances.map(formatPerformance),
    // The feed guarantees a currency whenever there are prices.
    prices: currency
      ? concert.prices.map((price) => ({
          name: price.name,
          online: formatPrice(price.onlinePriceMinor, currency),
          door:
            price.doorPriceMinor === null
              ? null
              : formatPrice(price.doorPriceMinor, currency),
        }))
      : [],
  };
}

export type PresentedConcert = ReturnType<typeof concertPresentation>;
