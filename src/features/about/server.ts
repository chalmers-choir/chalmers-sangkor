import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicationEditor } from "@/lib/publication/editor";
import { richTextAttribution } from "@/features/media/reference";
import { requireWebsiteOwner } from "@/lib/auth/server";

import { aboutContract, aboutId } from "./contract";
import { originalAbout } from "./seed";

const editor = publicationEditor({
  kind: "about",
  contract: aboutContract,

  async prepareDraft(draft, _previous, tx) {
    return { ...draft, body: await richTextAttribution(tx, draft.body) };
  },
});

/** The initial text until someone publishes the page. */
export async function readPublishedAbout() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return (await editor.store().published(aboutId)) ?? originalAbout;
}

export function ownerAbout(headers: Headers) {
  return editor.readForOwner(headers, aboutId);
}

export async function recoverAbout(headers: Headers) {
  await requireWebsiteOwner(headers);
  await editor.store().import(aboutId, originalAbout, false, ["/om-oss/"]);
}

export function mutateAbout(headers: Headers, input: unknown) {
  return editor.mutate(headers, aboutId, input);
}
