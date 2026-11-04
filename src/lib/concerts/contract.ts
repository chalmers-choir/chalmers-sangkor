import { validateImageReference } from "@/lib/media/reference";
import type { FocalPoint } from "@/lib/media/contract";
import { performanceSummary } from "./time";
import type { PublicationContract } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
export type ConcertContent = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  venue: string;
  address: string;
  ticketUrl: string;
  image: string;
  imageCredit: string;
  featureAlt: string;
  detailAlt: string;
  featureFocal?: FocalPoint;
  detailFocal?: FocalPoint;
  label: string;
  headline: string;
  bodyHeading: string;
  paragraphs: string[];
  detailsHeading: string;
  paymentNote: string;
  ticketLabel: string;
  performances: { date: string }[];
  prices: { label: string; price: string }[];
};
export const concertId = "concert:julkonsert-2026";
const fields = [
  "slug",
  "title",
  "shortTitle",
  "description",
  "venue",
  "address",
  "ticketUrl",
  "image",
  "featureAlt",
  "detailAlt",
  "label",
  "headline",
  "bodyHeading",
  "detailsHeading",
  "paymentNote",
  "ticketLabel",
] as const;
function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.length > 10000)
    throw new PublicationError(
      "Fyll i alla textfält (högst 10 000 tecken).",
      422,
    );
  return value.trim();
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length || value.length > 50)
    throw new PublicationError("Ange mellan 1 och 50 poster.", 422);
  return value;
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new PublicationError("Ogiltigt innehåll.", 422);
  return value as Record<string, unknown>;
}
export const concertContract: PublicationContract<ConcertContent> = {
  parse(value) {
    const raw = object(value);
    const content = Object.fromEntries(
      fields.map((key) => [key, text(raw[key])]),
    ) as unknown as ConcertContent;
    if (
      raw.imageCredit !== undefined &&
      (typeof raw.imageCredit !== "string" || raw.imageCredit.length > 1000)
    )
      throw new PublicationError(
        "Bildkällan får vara högst 1 000 tecken.",
        422,
      );
    content.imageCredit = (raw.imageCredit as string | undefined)?.trim() ?? "";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(content.slug))
      throw new PublicationError("Ogiltig adress.", 422);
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
    for (const key of ["featureFocal", "detailFocal"] as const) {
      const focal =
        raw[key] === undefined ? { x: 50, y: 50 } : object(raw[key]);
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
        throw new PublicationError(
          "Bildens fokus måste ligga mellan 0 och 100 procent.",
          422,
        );
      content[key] = { x: focal.x, y: focal.y };
    }
    content.paragraphs = list(raw.paragraphs).map(text);
    content.performances = list(raw.performances).map((show) => {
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
    });
    content.performances.sort(
      (a, b) => Date.parse(a.date) - Date.parse(b.date),
    );
    content.prices = list(raw.prices).map((price) => {
      const row = object(price);
      return { label: text(row.label), price: text(row.price) };
    });
    return content;
  },
  async validateReferences(content, tx) {
    await validateImageReference(content.image, tx);
  },
};
export function concertPresentation(content: ConcertContent) {
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      ...options,
    }).format(new Date(date));
  const first = content.performances[0].date;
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
