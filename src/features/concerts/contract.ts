import { validateImageReference } from "@/features/media/reference";
import type { FocalPoint } from "@/features/media/contract";
import { performanceSummary } from "./time";
import type { PublicationContract } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
export const performingChoirs = ["mk", "dk", "kk"] as const;
export type PerformingChoir = (typeof performingChoirs)[number];
export type ConcertContent = {
  performingChoirs: PerformingChoir[];
  slug: string;
  title: string;
  description: string;
  longDescription: string;
  venue: string;
  address: string;
  isFree: boolean;
  ticketUrl: string;
  paymentNote: string;
  performances: { date: string }[];
  prices: { label: string; price: string }[];
  // Image metadata is captured from the library when selecting a version.
  image: string;
  imageCredit: string;
  featureAlt: string;
  detailAlt: string;
  featureFocal?: FocalPoint;
  detailFocal?: FocalPoint;
};
export const concertId = "concert:julkonsert-2026";
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new PublicationError("Ogiltigt innehåll.", 422);
  return value as Record<string, unknown>;
}
function text(value: unknown, maximum = 10000): string {
  if (typeof value !== "string" || value.length > maximum)
    throw new PublicationError("Ogiltigt textfält.", 422);
  return value.trim();
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > 50)
    throw new PublicationError("Ange högst 50 poster.", 422);
  return value;
}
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
export const concertContract: PublicationContract<ConcertContent> = {
  parse(value) {
    const raw = object(value);
    const content = emptyConcert(text(raw.slug));
    for (const key of [
      "title",
      "description",
      "venue",
      "address",
      "ticketUrl",
      "paymentNote",
    ] as const)
      content[key] = text(raw[key] ?? "");
    if (raw.isFree !== undefined && typeof raw.isFree !== "boolean")
      throw new PublicationError("Ogiltigt val för fri entré.", 422);
    content.isFree = raw.isFree === true;
    content.longDescription = text(
      raw.longDescription ??
        (Array.isArray(raw.paragraphs)
          ? raw.paragraphs.map((p) => text(p)).join("\n\n")
          : ""),
      500000,
    );
    for (const key of [
      "image",
      "imageCredit",
      "featureAlt",
      "detailAlt",
    ] as const)
      content[key] = text(raw[key] ?? "");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(content.slug))
      throw new PublicationError("Ogiltig adress.", 422);
    if (content.ticketUrl) {
      try {
        const url = new URL(content.ticketUrl);
        if (url.protocol !== "https:" || url.username || url.password)
          throw new Error();
      } catch {
        throw new PublicationError(
          "Biljettlänken måste vara en fullständig https-adress.",
          422,
        );
      }
    }
    for (const key of ["featureFocal", "detailFocal"] as const) {
      if (raw[key] === undefined) continue;
      const focal = object(raw[key]);
      if (
        typeof focal.x !== "number" ||
        typeof focal.y !== "number" ||
        !Number.isFinite(focal.x) ||
        !Number.isFinite(focal.y) ||
        focal.x < 0 ||
        focal.x > 100 ||
        focal.y < 0 ||
        focal.y > 100
      )
        throw new PublicationError("Ogiltigt bildfokus.", 422);
      content[key] = { x: focal.x, y: focal.y };
    }
    if (raw.performingChoirs !== undefined) {
      if (
        !Array.isArray(raw.performingChoirs) ||
        raw.performingChoirs.some(
          (choir) => !performingChoirs.includes(choir),
        ) ||
        new Set(raw.performingChoirs).size !== raw.performingChoirs.length
      )
        throw new PublicationError("Ogiltigt val av körer.", 422);
      content.performingChoirs = performingChoirs.filter(
        (choir) =>
          raw.performingChoirs instanceof Array &&
          raw.performingChoirs.includes(choir),
      );
    }
    content.performances = list(raw.performances)
      .map((show) => {
        const date = text(object(show).date);
        if (
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(
            date,
          ) ||
          !Number.isFinite(Date.parse(date)) ||
          new Date(`${date.slice(0, 10)}T00:00:00Z`)
            .toISOString()
            .slice(0, 10) !== date.slice(0, 10) ||
          Number(date.slice(11, 13)) > 23 ||
          Number(date.slice(14, 16)) > 59 ||
          (date.slice(16, 17) === ":" && Number(date.slice(17, 19)) > 59)
        )
          throw new PublicationError(
            "Datumet eller klockslaget är ogiltigt. Välj en giltig tid i kalendern.",
            422,
          );
        return { date };
      })
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    content.prices = list(raw.prices ?? []).map((price) => {
      const row = object(price);
      return { label: text(row.label), price: text(row.price) };
    });
    return content;
  },
  async validateReferences(content, tx) {
    if (content.image) await validateImageReference(content.image, tx);
  },
  validatePublication(content) {
    if (
      !content.title ||
      !content.description ||
      !content.longDescription ||
      !content.venue ||
      !content.address ||
      !content.performances.length ||
      content.prices.some((price) => !price.label || !price.price)
    )
      throw new PublicationError(
        "Fyll i namn, kort och lång beskrivning, plats och föreställningar före publicering.",
        422,
      );
  },
};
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
