import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { bannerContract, bannerId, defaultBanner } from "./contract";
function store() {
  return publicationStore(serverDatabase(), "banner", bannerContract);
}
export async function readPublishedBanner() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(bannerId);
}
export async function ownerBanner(
  headers: Headers,
  { initialize = true } = {},
) {
  await requireWebsiteOwner(headers);
  const publication = store();
  if (initialize)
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
      state: await publication.save(bannerId, expected, content),
      message: "Utkast sparat.",
    };
  const outcome = await settlePublication(
    publication,
    bannerId,
    invalidate,
    operation === "publish"
      ? () => publication.publish(bannerId, expected)
      : undefined,
  );
  if (outcome.refreshStatus === "unknown")
    return {
      refreshStatus: outcome.refreshStatus,
      message:
        operation === "publish"
          ? "Publiceringen är sparad. Status för uppdatering av publika sidor är okänd."
          : "Status för uppdatering av publika sidor är okänd.",
    };
  return {
    state: outcome.state,
    message:
      outcome.refreshStatus === "pending"
        ? "Publiceringen är sparad, men uppdatering av publika sidor väntar."
        : "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
