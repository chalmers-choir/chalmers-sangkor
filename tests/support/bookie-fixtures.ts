// Bookie feed entries shaped like `GET /api/website/concerts` (csk-bookie
// contracts/openapi.json, schema WebsiteConcert). Dates are relative to `now`
// so the upcoming and archived Concerts stay that way.

const day = 24 * 60 * 60 * 1000;

function at(now: Date, days: number, hour: number) {
  const date = new Date(now.getTime() + days * day);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

const vasaaulan = {
  venue: "Vasaaulan",
  address: "Universitetsplatsen 1, Göteborg",
  directions: "Gå in från Vasaparken.\nHissen är till höger.",
};

export function ticketedConcert(bookie: string, now = new Date()) {
  return {
    slug: "julkonsert-2026",
    title: "Julkonsert med Chalmers Sångkör",
    summary: "Välkända julsånger och tre körer som fyller Vasaaulan med sång.",
    body: "Chalmers Sångkör samlar alla tre körerna.\n\nKonserten leds av Mathias Harms.",
    paymentNote: "Biljetter kan också köpas i dörren med Swish.",
    image: {
      url: `${bookie}/api/events/julkonsert-2026/image/Xq3v9sKd2mPa`,
      alt: "Kören på scen i Vasaaulan.",
      credit: "CFFC, Hannah Oliv",
      focalPoint: { x: 30, y: 70 },
      width: 1024,
      height: 683,
    },
    poster: {
      url: `${bookie}/api/events/julkonsert-2026/poster/Pq7v9sKd2mPa`,
      width: 1000,
      height: 1414,
    },
    subchoirs: ["mk", "dk", "kk"],
    freeEntry: false,
    currency: "SEK",
    prices: [
      { name: "Ordinarie", onlinePriceMinor: 15000, doorPriceMinor: 18000 },
      { name: "Student", onlinePriceMinor: 10050, doorPriceMinor: null },
    ],
    bookingUrl: `${bookie}/events/julkonsert-2026`,
    performances: [
      {
        startsAt: at(now, 30, 19),
        timeZone: "Europe/Stockholm",
        location: vasaaulan,
      },
      {
        startsAt: at(now, 31, 14),
        timeZone: "Europe/Stockholm",
        location: vasaaulan,
      },
    ],
  };
}

/** Free entry, no image, and a second Performance at an overridden Location. */
export function freeConcert(now = new Date()) {
  return {
    slug: "varkonsert",
    title: "Vårkonsert i Domkyrkan",
    summary: "Kammarkören sjunger in våren.",
    body: "Fri entré för alla.",
    paymentNote: null,
    image: null,
    poster: null,
    subchoirs: ["kk"],
    freeEntry: true,
    currency: null,
    prices: [],
    bookingUrl: null,
    performances: [
      {
        startsAt: at(now, 60, 17),
        timeZone: "Europe/Stockholm",
        location: vasaaulan,
      },
      {
        startsAt: at(now, 61, 17),
        timeZone: "Europe/Stockholm",
        location: {
          venue: "Göteborgs domkyrka",
          address: "Kyrkogatan 28",
          directions: null,
        },
      },
    ],
  };
}

export function pastConcert(bookie: string, now = new Date()) {
  return {
    ...ticketedConcert(bookie, now),
    slug: "hostkonsert-arkiv",
    title: "Höstkonsert i arkivet",
    bookingUrl: `${bookie}/events/hostkonsert-arkiv`,
    performances: [
      {
        startsAt: at(now, -60, 18),
        timeZone: "Europe/Stockholm",
        location: vasaaulan,
      },
    ],
  };
}

export function bookieFeed(bookie: string, now = new Date()) {
  return [
    pastConcert(bookie, now),
    ticketedConcert(bookie, now),
    freeConcert(now),
  ];
}
