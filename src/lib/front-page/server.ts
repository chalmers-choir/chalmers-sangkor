import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { frontPageContract, frontPageId } from "./contract";
function store() {
  return publicationStore(authServices().db, "front-page", frontPageContract);
}
export async function readPublishedFrontPage() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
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
  const outcome = await settlePublication(
    publication,
    key,
    invalidate,
    operation === "publish"
      ? () => publication.publish(key, expected)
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
