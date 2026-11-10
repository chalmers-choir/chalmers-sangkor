import "server-only";
import { contentDatabase } from "@/db/server";
import { cacheLife, cacheTag, io } from "next/cache";
import { requireWebsitePermission } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { faqsContract, faqsId } from "./contract";
function store() {
  return publicationStore(contentDatabase(), "faqs", faqsContract);
}
export async function readPublishedFaqs() {
  await io();
  return cachedReadPublishedFaqs();
}
async function cachedReadPublishedFaqs() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(faqsId);
}
export async function ownerFaqs(headers: Headers) {
  await requireWebsitePermission(headers, "faq.manage");
  return store().read(faqsId);
}
export async function mutateFaqs(
  headers: Headers,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsitePermission(headers, "faq.manage");
  if (
    !["save", "publish", "refresh"].includes(operation) ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save")
    return {
      state: await publication.save(faqsId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") await publication.publish(faqsId, expected);
  try {
    await publication.refresh(faqsId, invalidate);
  } catch {
    return {
      state: await publication.read(faqsId),
      message:
        "Publiceringen är sparad, men uppdatering av publika sidor väntar.",
    };
  }
  return {
    state: await publication.read(faqsId),
    message: "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
