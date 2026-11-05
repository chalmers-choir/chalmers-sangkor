import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { publicationTag, publishedContentTag } from "@/lib/publication/cache";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import {
  recruitmentContract,
  recruitmentId,
  validateRecruitmentPublication,
} from "./contract";
function store() {
  return publicationStore(
    authServices().db,
    "recruitment",
    recruitmentContract,
  );
}
export async function readPublishedRecruitment() {
  return publishedRecruitment();
}
async function publishedRecruitment() {
  "use cache";
  cacheLife("hours");
  cacheTag(publishedContentTag, publicationTag("recruitment"));
  return store().published(recruitmentId);
}
export async function ownerRecruitment(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(recruitmentId);
}
export async function mutateRecruitment(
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
      state: await publication.save(recruitmentId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") {
    const state = await publication.read(recruitmentId);
    if (state.version !== expected)
      throw new PublicationError(
        "Innehållet har ändrats. Läs in den senaste versionen.",
      );
    validateRecruitmentPublication(state.working);
    await publication.publish(recruitmentId, expected);
  }
  try {
    await publication.refresh(recruitmentId, invalidate);
  } catch {
    return {
      state: await publication.read(recruitmentId),
      message:
        "Publiceringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen.",
    };
  }
  revalidateTag(publishedContentTag, "max");
  revalidateTag(publicationTag("recruitment"), "max");
  return {
    state: await publication.read(recruitmentId),
    message:
      "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
