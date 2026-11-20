import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { publicationUnits } from "@/db/schema";
import { cacheLife, cacheTag } from "next/cache";
import { imageAttribution } from "@/features/media/reference";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import {
  concertContract,
  concertId,
  emptyConcert,
  concertCollections,
} from "./contract";
function store() {
  return publicationStore(serverDatabase(), "concert", concertContract);
}
export async function readPublishedConcerts() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().publishedList();
}
export async function readPublishedConcert(slug?: string) {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  if (!slug) return concertCollections(await readPublishedConcerts()).featured;
  const [row] = await serverDatabase()
    .select({ current: publicationUnits.current })
    .from(publicationUnits)
    .where(
      and(
        eq(publicationUnits.kind, "concert"),
        eq(publicationUnits.hidden, false),
        sql`${publicationUnits.current}->>'slug' = ${slug}`,
      ),
    )
    .limit(1);
  return row?.current ? concertContract.parse(row.current) : null;
}
export async function readConcertCollections() {
  "use cache";
  cacheLife("hours");
  cacheTag("publications");
  return concertCollections(await readPublishedConcerts());
}
export async function ownerConcerts(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().list();
}
export async function ownerConcert(headers: Headers, id = concertId) {
  await requireWebsiteOwner(headers);
  return store().read(id);
}
export type ConcertOperation =
  "create" | "save" | "publish" | "hide" | "show" | "refresh";
export async function mutateConcert(
  headers: Headers,
  operation: ConcertOperation,
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
  id = concertId,
) {
  await requireWebsiteOwner(headers);
  if (
    !["create", "save", "publish", "hide", "show", "refresh"].includes(
      operation,
    ) ||
    (operation !== "create" &&
      (!Number.isSafeInteger(expected) || expected < 1))
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  if (typeof id !== "string" || id.length > 250 || !id.startsWith("concert:"))
    throw new PublicationError("Ogiltig konsert.", 422);
  const publication = store();
  if (operation === "create") {
    const title =
      typeof content === "object" && content !== null && "title" in content
        ? content.title
        : "";
    if (typeof title !== "string" || !title.trim() || title.length > 200)
      throw new PublicationError(
        "Ange konsertens namn (högst 200 tecken).",
        422,
      );
    const suffix = crypto.randomUUID();
    const base =
      title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80) || "konsert";
    const slug = `${base}-${suffix}`;
    const createdId = `concert:${slug}`;
    await publication.import(
      createdId,
      { ...emptyConcert(slug), title: title.trim() },
      false,
      ["/", "/konserter/", `/konserter/${slug}/`, "/sitemap.xml"],
      true,
    );
    return {
      state: await publication.read(createdId),
      message: "Konsert skapad som utkast.",
    };
  }
  if (operation === "save") {
    if (!content || typeof content !== "object" || Array.isArray(content))
      throw new PublicationError("Ogiltigt innehåll.", 422);
    // Slug and image attribution are controlled by the server.
    const input = content as Record<string, unknown>;
    if ("image" in input && typeof input.image !== "string")
      throw new PublicationError("Ogiltig bild.", 422);
    return {
      state: await publication.savePrepared(
        id,
        expected,
        async (previous, tx) => {
          const working = { ...previous };
          for (const key of [
            "title",
            "description",
            "longDescription",
            "paymentNote",
            "venue",
            "address",
            "ticketUrl",
            "isFree",
            "performances",
            "prices",
            "performingChoirs",
          ] as const)
            if (key in input) Object.assign(working, { [key]: input[key] });
          if (
            typeof input.image === "string" &&
            input.image !== previous.image
          ) {
            const attribution = await imageAttribution(tx, input.image);
            working.image = input.image;
            working.imageCredit = attribution.credit;
            working.featureAlt = attribution.alt;
            working.detailAlt = attribution.alt;
            working.featureFocal = undefined;
            working.detailFocal = undefined;
          }
          if (working.image && "featureFocal" in input)
            Object.assign(working, { featureFocal: input.featureFocal });
          return working;
        },
      ),
      message: "Utkast sparat.",
    };
  }
  const outcome = await settlePublication(
    publication,
    id,
    invalidate,
    operation === "refresh"
      ? undefined
      : async () => {
          if (operation === "publish") return publication.publish(id, expected);
          const state = await publication.read(id);
          if (operation === "show" && !state.current)
            return publication.publish(id, expected, true);
          return publication.visibility(id, expected, operation === "hide");
        },
  );
  if (outcome.refreshStatus === "unknown")
    return {
      refreshStatus: outcome.refreshStatus,
      message:
        operation === "refresh"
          ? "Status för uppdatering av publika sidor är okänd."
          : "Ändringen är sparad. Status för uppdatering av publika sidor är okänd.",
    };
  const { state } = outcome;
  return {
    state,
    message:
      outcome.refreshStatus === "pending"
        ? "Ändringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen."
        : operation === "publish" && state.hidden
          ? "Publiceringen är sparad. Konserten är fortfarande dold."
          : "Ändringen är sparad. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
