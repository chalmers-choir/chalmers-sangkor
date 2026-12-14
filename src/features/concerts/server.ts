import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";

import { imageAttribution } from "@/features/media/reference";
import { requireWebsiteOwner } from "@/lib/auth/server";
import {
  describeRefresh,
  parseRequest,
  publicationEditor,
  type PublicationResult,
} from "@/lib/publication/editor";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { settlePublication } from "@/lib/publication/recovery";
import {
  PublicationError,
  type PublicationState,
  type PublicationTransaction,
} from "@/lib/publication/store";

import {
  concertContract,
  concertId,
  emptyConcert,
  type ConcertContent,
} from "./contract";
import { parseBookieFeed, type Concert } from "./feed";
import { concertCollections } from "./presentation";

const editor = publicationEditor({
  kind: "concert",
  contract: concertContract,
});

/** Invalidated by Bookie's revalidation call. */
export const bookieConcertsTag = "bookie-concerts";

// The last good feed, served while Bookie is unreachable or misbehaving.
let lastKnownConcerts: Concert[] = [];

async function fetchBookieConcerts() {
  const bookieUrl = process.env.BOOKIE_URL;
  if (!bookieUrl) throw new Error("BOOKIE_URL is not configured.");

  const response = await fetch(new URL("/api/website/concerts", bookieUrl), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Bookie answered ${response.status}.`);

  return parseBookieFeed(await response.json());
}

/** Bookie's Concerts. `fresh` is false when this is the last known copy. */
async function readBookieFeed() {
  "use cache";
  cacheTag(bookieConcertsTag);

  try {
    lastKnownConcerts = await fetchBookieConcerts();
    cacheLife("hours");
    return { concerts: lastKnownConcerts, fresh: true };
  } catch (error) {
    console.error("Could not read Concerts from Bookie.", error);
    // Try again soon, but keep the page prerenderable.
    cacheLife("minutes");
    return { concerts: lastKnownConcerts, fresh: false };
  }
}

function feedLifetime(fresh: boolean) {
  if (fresh) cacheLife("hours");
  else cacheLife("minutes");
}

export async function readPublishedConcerts() {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concerts;
}

export async function readPublishedConcert(slug: string) {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concerts.find((concert) => concert.slug === slug) ?? null;
}

export async function readConcertCollections() {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concertCollections(concerts);
}

export async function ownerConcerts(headers: Headers) {
  await requireWebsiteOwner(headers);
  return editor.store().list();
}

export function ownerConcert(headers: Headers, id = concertId) {
  return editor.readForOwner(headers, id);
}

const concertRequestSchema = z
  .object({
    operation: z.enum(["create", "save", "publish", "hide", "show", "refresh"]),
    // A new concert has no version yet, so `create` sends 0.
    expected: z.number().int().nonnegative(),
    content: z.unknown().optional(),
    id: z
      .string()
      .max(250)
      .startsWith("concert:", "Ogiltig konsert.")
      .default(concertId),
  })
  .refine((request) => request.operation === "create" || request.expected > 0);

export type ConcertRequest = z.input<typeof concertRequestSchema>;
export type ConcertOperation = ConcertRequest["operation"];

export async function mutateConcert(
  headers: Headers,
  input: unknown,
): Promise<PublicationResult<PublicationState<ConcertContent>>> {
  await requireWebsiteOwner(headers);
  const { operation, expected, content, id } = parseRequest(
    concertRequestSchema,
    input,
  );

  if (operation === "create") return createConcert(content);

  if (operation === "save") {
    const state = await editor
      .store()
      .savePrepared(id, expected, (previous, tx) =>
        applyDraft(previous, content, tx),
      );
    return { state, message: "Utkast sparat." };
  }

  return changePublication(id, operation, expected);
}

const newConcertSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

async function createConcert(content: unknown) {
  const parsed = newConcertSchema.safeParse(content);
  if (!parsed.success) {
    throw new PublicationError("Ange konsertens namn (högst 200 tecken).", 422);
  }

  const { title } = parsed.data;
  const slug = `${slugify(title)}-${crypto.randomUUID()}`;
  const id = `concert:${slug}`;
  const store = editor.store();

  await store.import(
    id,
    { ...emptyConcert(slug), title },
    false,
    ["/", "/konserter/", `/konserter/${slug}/`, "/sitemap.xml"],
    true,
  );

  return {
    state: await store.read(id),
    message: "Konsert skapad som utkast.",
  };
}

function slugify(title: string) {
  const slug = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  return slug || "konsert";
}

/** Owner-editable fields. The slug and image credits stay under server control. */
const editableFields = [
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
] as const;

async function applyDraft(
  previous: ConcertContent,
  content: unknown,
  tx: PublicationTransaction,
) {
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    throw new PublicationError("Ogiltigt innehåll.", 422);
  }

  const input = content as Record<string, unknown>;
  if ("image" in input && typeof input.image !== "string") {
    throw new PublicationError("Ogiltig bild.", 422);
  }

  const draft = { ...previous };
  for (const field of editableFields) {
    if (field in input) Object.assign(draft, { [field]: input[field] });
  }

  // A new image brings its library alt text and credit, and resets the crop.
  if (typeof input.image === "string" && input.image !== previous.image) {
    const attribution = await imageAttribution(tx, input.image);
    draft.image = input.image;
    draft.imageCredit = attribution.credit;
    draft.featureAlt = attribution.alt;
    draft.detailAlt = attribution.alt;
    draft.featureFocal = undefined;
    draft.detailFocal = undefined;
  }

  if (draft.image && "featureFocal" in input) {
    Object.assign(draft, { featureFocal: input.featureFocal });
  }

  return draft;
}

async function changePublication(
  id: string,
  operation: "publish" | "hide" | "show" | "refresh",
  expected: number,
) {
  const store = editor.store();

  async function commit() {
    if (operation === "publish") return store.publish(id, expected);

    // Showing a concert that was never published publishes it.
    const state = await store.read(id);
    if (operation === "show" && !state.current) {
      return store.publish(id, expected, true);
    }

    return store.visibility(id, expected, operation === "hide");
  }

  const outcome = await settlePublication(
    store,
    id,
    (paths) => invalidatePublication(paths),
    operation === "refresh" ? undefined : commit,
  );
  const result = describeRefresh(
    outcome,
    operation !== "refresh",
    "Ändringen är sparad.",
  );

  if (
    result.refreshStatus === "clear" &&
    operation === "publish" &&
    result.state.hidden
  ) {
    return {
      ...result,
      message: "Publiceringen är sparad. Konserten är fortfarande dold.",
    };
  }

  return result;
}
