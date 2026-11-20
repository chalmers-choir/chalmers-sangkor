import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicationEditor } from "@/lib/publication/editor";

import { aboutContract, aboutId } from "./contract";

const editor = publicationEditor({ kind: "about", contract: aboutContract });

export async function readPublishedAbout() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return editor.store().published(aboutId);
}

export function ownerAbout(headers: Headers) {
  return editor.readForOwner(headers, aboutId);
}

export function mutateAbout(headers: Headers, input: unknown) {
  return editor.mutate(headers, aboutId, input);
}
