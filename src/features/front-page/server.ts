import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { imageAttribution } from "@/features/media/reference";
import { publicationEditor } from "@/lib/publication/editor";

import { frontPageContract, frontPageId } from "./contract";
import { originalFrontPage } from "./seed";

const editor = publicationEditor({
  kind: "front-page",
  contract: frontPageContract,
  async prepareDraft(draft, previous, tx) {
    const attribution = await imageAttribution(tx, draft.image, previous);
    return { ...draft, ...attribution };
  },
});

/** Shown until someone publishes a front page. The image library may be empty, so its photo is static. */
const unpublishedFrontPage = {
  ...originalFrontPage,
  image: "/images/choir-outdoors.webp",
};

export async function readPublishedFrontPage() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return (await editor.store().published(frontPageId)) ?? unpublishedFrontPage;
}

export function ownerFrontPage(headers: Headers) {
  return editor.readForOwner(headers, frontPageId);
}

export function mutateFrontPage(headers: Headers, input: unknown) {
  return editor.mutate(headers, frontPageId, input);
}
