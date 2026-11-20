import { z } from "zod";

import { validateImageReference } from "@/features/media/reference";
import {
  focalPoint,
  httpsUrl,
  schemaContract,
  text,
} from "@/lib/publication/contract";
import { PublicationError } from "@/lib/publication/store";

import { performanceSummary } from "./time";

export const concertId = "concert:julkonsert-2026";

export const performingChoirs = ["mk", "dk", "kk"] as const;
export type PerformingChoir = (typeof performingChoirs)[number];

/** An ISO date and time with an offset, such as 2026-11-27T19:00+01:00. */
function isPerformanceTime(date: string) {
  const format =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;
  if (!format.test(date) || !Number.isFinite(Date.parse(date))) return false;

  // Date.parse rolls over impossible days such as 2026-02-30.
  const day = date.slice(0, 10);
  const calendarDay = new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10);
  if (calendarDay !== day) return false;

  const hours = Number(date.slice(11, 13));
  const minutes = Number(date.slice(14, 16));
  const seconds = date[16] === ":" ? Number(date.slice(17, 19)) : 0;
  return hours <= 23 && minutes <= 59 && seconds <= 59;
}

const performanceSchema = z.object({
  date: text(100).refine(
    isPerformanceTime,
    "Datumet eller klockslaget är ogiltigt. Välj en giltig tid i kalendern.",
  ),
});

const priceSchema = z.object({ label: text(10000), price: text(10000) });

const optionalText = text(10000).default("");

const concertSchema = z
  .object({
    slug: text(10000).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Ogiltig adress."),
    title: optionalText,
    description: optionalText,
    longDescription: text(500000).optional(),
    // Older snapshots stored the long description as paragraphs.
    paragraphs: z.array(text(10000)).optional(),
    venue: optionalText,
    address: optionalText,
    isFree: z.boolean("Ogiltigt val för fri entré.").default(false),
    ticketUrl: httpsUrl(
      "Biljettlänken måste vara en fullständig https-adress.",
    ).default(""),
    paymentNote: optionalText,
    performingChoirs: z
      .array(z.enum(performingChoirs))
      .refine(
        (choirs) => new Set(choirs).size === choirs.length,
        "Ogiltigt val av körer.",
      )
      .default([]),
    performances: z.array(performanceSchema).max(50, "Ange högst 50 poster."),
    prices: z.array(priceSchema).max(50, "Ange högst 50 poster.").default([]),
    // Image alt text and credit are copied from the library on selection.
    image: optionalText,
    imageCredit: optionalText,
    featureAlt: optionalText,
    detailAlt: optionalText,
    featureFocal: focalPoint.optional(),
    detailFocal: focalPoint.optional(),
  })
  .transform(({ paragraphs, ...concert }) => ({
    ...concert,
    longDescription: concert.longDescription ?? paragraphs?.join("\n\n") ?? "",
    // Keep choirs in a fixed order and performances by time.
    performingChoirs: performingChoirs.filter((choir) =>
      concert.performingChoirs.includes(choir),
    ),
    performances: [...concert.performances].sort(
      (a, b) => Date.parse(a.date) - Date.parse(b.date),
    ),
  }));

export type ConcertContent = z.infer<typeof concertSchema>;

export function emptyConcert(slug: string): ConcertContent {
  return {
    slug,
    performingChoirs: [],
    title: "",
    description: "",
    longDescription: "",
    venue: "",
    address: "",
    isFree: false,
    ticketUrl: "",
    paymentNote: "",
    performances: [],
    prices: [],
    image: "",
    imageCredit: "",
    featureAlt: "",
    detailAlt: "",
  };
}

/** Drafts may be incomplete; a published concert needs all of this. */
function validateConcertPublication(content: ConcertContent) {
  const complete =
    content.title &&
    content.description &&
    content.longDescription &&
    content.venue &&
    content.address &&
    content.performances.length > 0 &&
    content.prices.every((price) => price.label && price.price);

  if (!complete) {
    throw new PublicationError(
      "Fyll i namn, kort och lång beskrivning, plats och föreställningar före publicering.",
      422,
    );
  }
}

export const concertContract = schemaContract(
  concertSchema,
  "Kontrollera konsertens uppgifter.",
  {
    async validateReferences(content, tx) {
      if (content.image) await validateImageReference(content.image, tx);
    },
    validatePublication: validateConcertPublication,
  },
);

export function concertCollections(
  concerts: ConcertContent[],
  now = new Date(),
) {
  const day = (date: Date) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  const today = day(now);
  const final = (concert: ConcertContent) =>
    Date.parse(concert.performances.at(-1)!.date);
  const next = (concert: ConcertContent) =>
    Date.parse(
      concert.performances.find(
        (show) => Date.parse(show.date) >= now.getTime(),
      )?.date ?? concert.performances.at(-1)!.date,
    );
  const upcoming = concerts
    .filter(
      (concert) =>
        concert.performances.length && day(new Date(final(concert))) >= today,
    )
    .sort((a, b) => next(a) - next(b));
  const archive = concerts
    .filter(
      (concert) =>
        concert.performances.length && day(new Date(final(concert))) < today,
    )
    .sort((a, b) => final(b) - final(a));
  return { upcoming, archive, featured: upcoming[0] ?? null };
}
export function concertPresentation(content: ConcertContent) {
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      ...options,
    }).format(new Date(date));
  const first = content.performances[0]?.date;
  if (!first)
    return {
      ...content,
      href: `/konserter/${content.slug}/`,
      featureSummary: "Inga föreställningar angivna",
      stampDays: "",
      stampMonth: "",
      performances: [],
    };
  const last = content.performances.at(-1)!.date;
  const firstDay = format(first, { day: "numeric" });
  const lastDay = format(last, { day: "numeric" });
  const sameMonth =
    format(first, { month: "numeric", year: "numeric" }) ===
    format(last, { month: "numeric", year: "numeric" });
  return {
    ...content,
    featureSummary: performanceSummary(content.performances),
    href: `/konserter/${content.slug}/`,
    stampDays: sameMonth
      ? firstDay === lastDay
        ? firstDay
        : `${firstDay}–${lastDay}`
      : `${format(first, { day: "numeric", month: "short" })}–${format(last, { day: "numeric", month: "short" })}`,
    stampMonth: format(last, { month: "long", year: "numeric" }),
    performances: content.performances.map((show) => ({
      ...show,
      day: format(show.date, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).replace(/^./, (c) => c.toUpperCase()),
      time: format(show.date, { hour: "2-digit", minute: "2-digit" }).replace(
        ":",
        ".",
      ),
    })),
  };
}
