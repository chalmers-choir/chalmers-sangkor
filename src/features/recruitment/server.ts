import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicationEditor } from "@/lib/publication/editor";

import { recruitmentContract, recruitmentId } from "./contract";

const editor = publicationEditor({
  kind: "recruitment",
  contract: recruitmentContract,
});

export async function readPublishedRecruitment() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return editor.store().published(recruitmentId);
}

export function ownerRecruitment(headers: Headers) {
  return editor.readForOwner(headers, recruitmentId);
}

export function mutateRecruitment(headers: Headers, input: unknown) {
  return editor.mutate(headers, recruitmentId, input);
}
