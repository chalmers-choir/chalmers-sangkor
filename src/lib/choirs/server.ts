import "server-only";
import { contentDatabase } from "@/db/server";
import { cacheLife, cacheTag, io } from "next/cache";
import { requireWebsitePermission } from "@/lib/auth/server";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { choirContract, choirId, choirIds } from "./contract";
import { choirs } from "@/content/site";
function store() {
  return publicationStore(contentDatabase(), "choir", choirContract);
}
export async function readPublishedChoirs() {
  await io();
  return cachedReadPublishedChoirs();
}
async function cachedReadPublishedChoirs() {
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
  await requireWebsitePermission(headers, "choir.manage");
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
  await requireWebsitePermission(headers, "choir.manage");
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
  return {
    state: await publication.read(key),
    message: "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.",
  };
}
