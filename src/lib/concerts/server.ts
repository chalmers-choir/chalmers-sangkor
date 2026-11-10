import "server-only";
import { contentDatabase } from "@/db/server";
import { and, eq, sql } from "drizzle-orm";
import { publicationUnits } from "@/db/schema";
import { cacheLife, cacheTag, io } from "next/cache";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { requireWebsitePermission } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import {
  concertContract,
  concertId,
  emptyConcert,
  concertCollections,
} from "./contract";
function store() {
  return publicationStore(contentDatabase(), "concert", concertContract);
}
export async function readPublishedConcerts() {
  await io();
  return cachedReadPublishedConcerts();
}
async function cachedReadPublishedConcerts() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().publishedList();
}
export async function readPublishedConcert(slug?: string) {
  await io();
  return cachedReadPublishedConcert(slug);
}
async function cachedReadPublishedConcert(slug?: string) {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  if (!slug) return concertCollections(await readPublishedConcerts()).featured;
  const [row] = await contentDatabase()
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
  await io();
  return cachedReadConcertCollections();
}
async function cachedReadConcertCollections() {
  "use cache";
  cacheLife("hours");
  cacheTag("publications");
  return concertCollections(await readPublishedConcerts());
}
export async function ownerConcerts(headers: Headers) {
  await requireWebsitePermission(headers, "concert.manage");
  return store().list();
}
export async function ownerConcert(headers: Headers, id = concertId) {
  await requireWebsitePermission(headers, "concert.manage");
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
  await requireWebsitePermission(headers, "concert.manage");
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
    const existing = await publication.read(id);
    if (!content || typeof content !== "object" || Array.isArray(content))
      throw new PublicationError("Ogiltigt innehåll.", 422);
    // Slug and image attribution are controlled by the server.
    const input = content as Record<string, unknown>;
    const working = { ...existing.working };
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
    if ("image" in input && typeof input.image !== "string")
      throw new PublicationError("Ogiltig bild.", 422);
    if (
      typeof input.image === "string" &&
      input.image !== existing.working.image
    ) {
      if (!input.image) {
        Object.assign(working, {
          image: "",
          imageCredit: "",
          featureAlt: "",
          detailAlt: "",
          featureFocal: undefined,
          detailFocal: undefined,
        });
      } else {
        const image = (await library().list()).find(
          (item) =>
            item.id === imageVersion(input.image as string) &&
            !item.deletionPending,
        );
        if (!image)
          throw new PublicationError("Välj en bild ur bildbiblioteket.", 422);
        Object.assign(working, {
          image: input.image,
          imageCredit: image.credit,
          featureAlt: image.alt,
          detailAlt: image.alt,
          featureFocal: undefined,
          detailFocal: undefined,
        });
      }
    }
    if (working.image && "featureFocal" in input)
      Object.assign(working, { featureFocal: input.featureFocal });
    return {
      state: await publication.save(id, expected, working),
      message: "Utkast sparat.",
    };
  }
  if (operation === "publish") await publication.publish(id, expected);
  if (operation === "hide" || operation === "show") {
    const state = await publication.read(id);
    if (operation === "show" && !state.current)
      await publication.publish(id, expected, true);
    else await publication.visibility(id, expected, operation === "hide");
  }
  try {
    await publication.refresh(id, invalidate);
  } catch {
    return {
      state: await publication.read(id),
      message:
        "Ändringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen.",
    };
  }
  const state = await publication.read(id);
  return {
    state,
    message:
      operation === "publish" && state.hidden
        ? "Publiceringen är sparad. Konserten är fortfarande dold."
        : "Ändringen är sparad. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
