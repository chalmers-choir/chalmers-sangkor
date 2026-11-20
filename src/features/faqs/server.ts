import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicationEditor } from "@/lib/publication/editor";

import { faqsContract, faqsId } from "./contract";

const editor = publicationEditor({ kind: "faqs", contract: faqsContract });

export async function readPublishedFaqs() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return editor.store().published(faqsId);
}

export function ownerFaqs(headers: Headers) {
  return editor.readForOwner(headers, faqsId);
}

export function mutateFaqs(headers: Headers, input: unknown) {
  return editor.mutate(headers, faqsId, input);
}
