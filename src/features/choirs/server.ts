import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { imageAttribution } from "@/features/media/reference";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { choirContract, choirId, choirIds } from "./contract";
import { choirs } from "@/content/site";
function store() {
  return publicationStore(serverDatabase(), "choir", choirContract);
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
    return {
      state: await publication.savePrepared(
        key,
        expected,
        async (previous, tx) => {
          const photo = await imageAttribution(tx, parsed.image, previous);
          const conductor = await imageAttribution(
            tx,
            parsed.conductorImage,
            {
              image: previous.conductorImage,
              alt: previous.conductorImageAlt,
              credit: previous.conductorImageCredit,
            },
            "Välj en bild på dirigenten ur bildbiblioteket.",
          );
          return {
            ...parsed,
            ...photo,
            conductorImageAlt: conductor.alt,
            conductorImageCredit: conductor.credit,
          };
        },
      ),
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
