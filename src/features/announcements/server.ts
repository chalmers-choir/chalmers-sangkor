import "server-only";

import { log } from "@/lib/log";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag, revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDatabase } from "@/db/server";
import { publicationUnits } from "@/db/schema";
import {
  imageAttribution,
  richTextAttribution,
} from "@/features/media/reference";
import { requireWebsiteOwner } from "@/lib/auth/server";
import {
  describeRefresh,
  parseRequest,
  publicationEditor,
} from "@/lib/publication/editor";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { settlePublication } from "@/lib/publication/recovery";
import { pageStatus } from "@/lib/publication/status";
import {
  PublicationError,
  type PublicationDatabase,
  type PublicationTransaction,
} from "@/lib/publication/store";

import {
  announcementContract,
  announcementKind,
  isOnFrontPage,
  newAnnouncement,
  swedishDate,
} from "./contract";

// Announcements appear on their own page, the front page and the sitemap.
async function invalidateAnnouncements(paths: string[]) {
  await invalidatePublication(["/", ...paths]);
  revalidatePath("/[slug]", "page");
}

const editor = publicationEditor({
  kind: announcementKind,
  contract: announcementContract,

  async prepareDraft(draft, previous, tx, id) {
    await requireFreeSlug(tx, draft.slug, id);
    const cover = await imageAttribution(tx, draft.image, {
      image: previous.image,
      alt: previous.imageAlt,
      credit: previous.imageCredit,
    });

    return {
      ...draft,
      imageAlt: cover.alt,
      imageCredit: cover.credit,
      body: await richTextAttribution(tx, draft.body),
    };
  },

  invalidate: invalidateAnnouncements,
});

/** Refuses an address that another Announcement uses, in its draft or live. */
async function requireFreeSlug(
  db: PublicationDatabase | PublicationTransaction,
  slug: string,
  id?: string,
) {
  const [taken] = await db
    .select({ id: publicationUnits.id })
    .from(publicationUnits)
    .where(
      and(
        eq(publicationUnits.kind, announcementKind),
        id ? ne(publicationUnits.id, id) : undefined,
        or(
          sql`${publicationUnits.working}->>'slug' = ${slug}`,
          sql`${publicationUnits.current}->>'slug' = ${slug}`,
        ),
      ),
    )
    .limit(1);

  if (taken) {
    throw new PublicationError("En annan sida använder redan adressen.", 422);
  }
}

const unitPrefix = `${announcementKind}:`;

/** The unit id of the Announcement that admin addresses call `id`. */
function announcementUnit(id: string) {
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)
  ) {
    throw new PublicationError("Sidan saknas.", 404);
  }

  return unitPrefix + id;
}

/** Every published, visible Announcement, newest first. */
export async function readPublishedAnnouncements() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");

  const units = await editor.store().list();

  return units
    .filter((unit) => unit.current && !unit.hidden)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .map((unit) => ({ ...unit.current!, publishedAt: unit.publishedAt! }));
}

export async function readPublishedAnnouncement(slug: string) {
  const announcements = await readPublishedAnnouncements();
  return announcements.find((item) => item.slug === slug) ?? null;
}

/**
 * The Announcements the front page shows today. Refreshed hourly so one
 * leaves the front page soon after its last day.
 */
export async function readFrontPageAnnouncements() {
  "use cache";
  cacheTag("publications");
  cacheLife({ stale: 300, revalidate: 3600, expire: 365 * 24 * 3600 });

  const today = swedishDate(new Date());
  const announcements = await readPublishedAnnouncements();
  return announcements.filter((item) => isOnFrontPage(item, today));
}

/** Every Announcement for the admin list, most recently saved first. */
export async function ownerAnnouncements(headers: Headers) {
  await requireWebsiteOwner(headers);
  const units = await editor.store().list();

  return units
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    .map((unit) => ({
      id: unit.id.slice(unitPrefix.length),
      title: unit.working.title,
      slug: unit.current?.slug ?? unit.working.slug,
      status: pageStatus(unit),
    }));
}

export function ownerAnnouncement(headers: Headers, id: string) {
  return editor.readForOwner(headers, announcementUnit(id));
}

const createRequest = z.object({
  title: z.string(),
  slug: z.string(),
});

/** Creates an unpublished Announcement and returns its id. */
export async function createAnnouncement(headers: Headers, input: unknown) {
  const { actorId } = await requireWebsiteOwner(headers);
  const { title, slug } = parseRequest(createRequest, input);
  const content = newAnnouncement(title, slug);

  const id = crypto.randomUUID();
  await requireFreeSlug(serverDatabase(), content.slug);
  await editor.store().import(announcementUnit(id), content, false, []);
  log.info("content.created", {
    kind: announcementKind,
    contentId: announcementUnit(id),
    actorId,
  });

  return { id };
}

const deleteRequest = z.object({ expected: z.number().int().positive() });

export async function deleteAnnouncement(
  headers: Headers,
  id: string,
  input: unknown,
) {
  const { actorId } = await requireWebsiteOwner(headers);
  const { expected } = parseRequest(deleteRequest, input);

  const published = await editor.store().remove(announcementUnit(id), expected);
  log.info("content.deleted", {
    kind: announcementKind,
    contentId: announcementUnit(id),
    actorId,
  });
  if (published) await invalidateAnnouncements([]);

  return { deleted: true };
}

const visibilityRequest = z.object({
  operation: z.enum(["hide", "show"]),
  expected: z.number().int().positive(),
});

/** Save, publish and refresh, plus hiding a published page and showing it again. */
export async function mutateAnnouncement(
  headers: Headers,
  id: string,
  input: unknown,
) {
  const unit = announcementUnit(id);
  const visibility = visibilityRequest.safeParse(input);
  if (!visibility.success) return editor.mutate(headers, unit, input);

  const { actorId } = await requireWebsiteOwner(headers);
  const { operation, expected } = visibility.data;
  const hide = operation === "hide";
  const store = editor.store();
  const outcome = await settlePublication(
    store,
    unit,
    invalidateAnnouncements,
    async () => {
      await store.visibility(unit, expected, hide);
      log.info(hide ? "content.hidden" : "content.shown", {
        kind: announcementKind,
        contentId: unit,
        actorId,
      });
    },
  );

  return describeRefresh(
    outcome,
    true,
    hide ? "Sidan är dold." : "Sidan visas igen.",
  );
}
