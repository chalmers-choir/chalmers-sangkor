import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { requireWebsiteOwner } from "@/lib/auth/server";
import { publicationEditor } from "@/lib/publication/editor";
import { invalidatePublication } from "@/lib/publication/invalidate";

import { bannerContract, bannerId, defaultBanner } from "./contract";

const editor = publicationEditor({
  kind: "banner",
  contract: bannerContract,
  // The banner sits in the public layout, so every page needs refreshing.
  invalidate: () => invalidatePublication(["/"], "layout"),
});

export async function readPublishedBanner() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return editor.store().published(bannerId);
}

/** Reads the banner, creating an empty unpublished one on first visit. */
export async function ownerBanner(
  headers: Headers,
  { initialize = true } = {},
) {
  await requireWebsiteOwner(headers);

  const store = editor.store();
  if (initialize) await store.import(bannerId, defaultBanner, false, ["/"]);

  return store.read(bannerId);
}

export function mutateBanner(headers: Headers, input: unknown) {
  return editor.mutate(headers, bannerId, input);
}
