import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { choirContract, choirId, choirIds } from "./contract";
import { choirs } from "@/content/site";
function store() {
  return publicationStore(authServices().db, "choir", choirContract);
}
export async function readPublishedChoirs() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  const contents = await Promise.all(
    choirIds.map((id) => store().published(`choir:${id}`)),
  );
  return choirs.flatMap((c, i) =>
    contents[i] ? [{ ...c, ...contents[i]! }] : [],
  );
}
export async function ownerChoir(headers: Headers, id: string) {
  await requireWebsiteOwner(headers);
  return store().read(`choir:${choirId(id)}`);
}
export async function mutateChoir(
  headers: Headers,
  id: string,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsiteOwner(headers);
  const key = `choir:${choirId(id)}`;
  if (
    !Number.isSafeInteger(expected) ||
    expected < 1 ||
    !["save", "publish", "refresh"].includes(operation)
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save") {
    const parsed = choirContract.parse(content);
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
    if (parsed.conductorImage !== old.working.conductorImage) {
      if (parsed.conductorImage) {
        const image = (await library().list()).find(
          (item) =>
            item.id === imageVersion(parsed.conductorImage) &&
            !("deletionPending" in item && item.deletionPending),
        );
        if (!image)
          throw new PublicationError(
            "Välj en bild på dirigenten ur bildbiblioteket.",
            422,
          );
        parsed.conductorImageAlt = image.alt;
        parsed.conductorImageCredit = image.credit;
      } else {
        parsed.conductorImageAlt = "";
        parsed.conductorImageCredit = "";
      }
    } else {
      parsed.conductorImageAlt = old.working.conductorImageAlt;
      parsed.conductorImageCredit = old.working.conductorImageCredit;
    }
    return {
      state: await publication.save(key, expected, parsed),
      message: "Utkast sparat.",
    };
  }
  const route = choirs.find((choir) => choir.id === id)!;
  const outcome = await settlePublication(
    publication,
    key,
    (paths) =>
      invalidate([
        ...new Set([
          ...paths,
          "/",
          "/om-oss/",
          `/om-oss/${route.aboutSlug}/`,
          "/sok-till-koren/",
        ]),
      ]),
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
