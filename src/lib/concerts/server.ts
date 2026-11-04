import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { publicationUnits } from "@/db/schema";
import { connection } from "next/server";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import {
  concertContract,
  concertId,
  emptyConcert,
  concertCollections,
} from "./contract";
function store() {
  return publicationStore(authServices().db, "concert", concertContract);
}
export async function readPublishedConcerts() {
  await connection();
  return store().publishedList();
}
export async function readPublishedConcert(slug?: string) {
  if (!slug) return concertCollections(await readPublishedConcerts()).featured;
  await connection();
  const [row] = await authServices()
    .db.select({ current: publicationUnits.current })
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
    // Slug and retained photo metadata are server-owned and immutable through this editor.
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
      "performances",
      "prices",
    ] as const)
      if (key in input) Object.assign(working, { [key]: input[key] });
    return {
      state: await publication.save(id, expected, working),
      message: "Utkast sparat.",
    };
  }
  if (operation === "publish") await publication.publish(id, expected);
  if (operation === "hide" || operation === "show")
    await publication.visibility(id, expected, operation === "hide");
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
