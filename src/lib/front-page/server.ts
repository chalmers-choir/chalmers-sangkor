import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { publicationTag, publishedContentTag } from "@/lib/publication/cache";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { frontPageContract, frontPageId } from "./contract";
function store() {
  return publicationStore(authServices().db, "front-page", frontPageContract);
}
export async function readPublishedFrontPage() {
  return publishedFrontPage();
}
async function publishedFrontPage() {
  "use cache";
  cacheLife("hours");
  cacheTag(publishedContentTag, publicationTag("front-page"));
  return store().published(frontPageId);
}
export async function ownerFrontPage(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(frontPageId);
}
export async function mutateFrontPage(
  headers: Headers,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsiteOwner(headers);
  const key = frontPageId;
  if (
    !Number.isSafeInteger(expected) ||
    expected < 1 ||
    !["save", "publish", "refresh"].includes(operation)
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save") {
    const parsed = frontPageContract.parse(content);
    const old = await publication.read(key);
    if (parsed.image !== old.working.image) {
      const image = (await library().list()).find(
        (item) =>
          item.id === imageVersion(parsed.image) &&
          !("deletionPending" in item && item.deletionPending),
      );
      if (!image)
        throw new PublicationError("Välj en bild ur bildbiblioteket.", 422);
      parsed.alt = image.alt;
      parsed.credit = image.credit;
    } else {
      parsed.alt = old.working.alt;
      parsed.credit = old.working.credit;
    }
    return {
      state: await publication.save(key, expected, parsed),
      message: "Utkast sparat.",
    };
  }
  if (operation === "publish") await publication.publish(key, expected);
  try {
    await publication.refresh(key, invalidate);
  } catch {
    return {
      state: await publication.read(key),
      message:
        "Publiceringen är sparad, men uppdatering av publika sidor väntar.",
    };
  }
  revalidateTag(publishedContentTag, "max");
  revalidateTag(publicationTag("front-page"), "max");
  return {
    state: await publication.read(key),
    message: "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
