import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { publicationTag, publishedContentTag } from "@/lib/publication/cache";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { faqsContract, faqsId } from "./contract";
function store() {
  return publicationStore(authServices().db, "faqs", faqsContract);
}
export async function readPublishedFaqs() {
  return publishedFaqs();
}
async function publishedFaqs() {
  "use cache";
  cacheLife("hours");
  cacheTag(publishedContentTag, publicationTag("faqs"));
  return store().published(faqsId);
}
export async function ownerFaqs(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(faqsId);
}
export async function mutateFaqs(
  headers: Headers,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsiteOwner(headers);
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
  revalidateTag(publishedContentTag, "max");
  revalidateTag(publicationTag("faqs"), "max");
  return {
    state: await publication.read(faqsId),
    message: "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
