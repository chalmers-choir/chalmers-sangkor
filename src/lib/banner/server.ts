import "server-only";
import { contentDatabase } from "@/db/server";
import { cacheLife, cacheTag, io } from "next/cache";
import { requireWebsitePermission } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { bannerContract, bannerId, defaultBanner } from "./contract";
function store() {
  return publicationStore(contentDatabase(), "banner", bannerContract);
}
export async function readPublishedBanner() {
  await io();
  return cachedReadPublishedBanner();
}
async function cachedReadPublishedBanner() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(bannerId);
}
export async function ownerBanner(headers: Headers) {
  await requireWebsitePermission(headers, "banner.manage");
  const publication = store();
  await publication.import(bannerId, defaultBanner, false, ["/"]);
  return publication.read(bannerId);
}
export async function mutateBanner(
  headers: Headers,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsitePermission(headers, "banner.manage");
  if (
    !["save", "publish", "refresh"].includes(operation) ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save")
    return {
      state: await publication.save(bannerId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") await publication.publish(bannerId, expected);
  try {
    await publication.refresh(bannerId, invalidate);
  } catch {
    return {
      state: await publication.read(bannerId),
      message:
        "Publiceringen är sparad, men uppdatering av publika sidor väntar.",
    };
  }
  return {
    state: await publication.read(bannerId),
    message: "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
