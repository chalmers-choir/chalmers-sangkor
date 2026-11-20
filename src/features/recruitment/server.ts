import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import {
  recruitmentContract,
  recruitmentId,
  validateRecruitmentPublication,
} from "./contract";
function store() {
  return publicationStore(serverDatabase(), "recruitment", recruitmentContract);
}
export async function readPublishedRecruitment() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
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
  const outcome = await settlePublication(
    publication,
    recruitmentId,
    invalidate,
    operation === "publish"
      ? async () => {
          const state = await publication.read(recruitmentId);
          if (state.version !== expected)
            throw new PublicationError(
              "Innehållet har ändrats. Läs in den senaste versionen.",
            );
          validateRecruitmentPublication(state.working);
          return publication.publish(recruitmentId, expected);
        }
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
        ? "Publiceringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen."
        : "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
