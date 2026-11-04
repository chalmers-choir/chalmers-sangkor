import "server-only";
import { connection } from "next/server";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { concertContract, concertId } from "./contract";
function store() {
  return publicationStore(authServices().db, "concert", concertContract);
}
export async function readPublishedConcert() {
  await connection();
  return store().published(concertId);
}
export async function ownerConcert(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(concertId);
}
export async function mutateConcert(
  headers: Headers,
  operation: "save" | "publish" | "restore" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsiteOwner(headers);
  if (
    !["save", "publish", "restore", "refresh"].includes(operation) ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  if (
    operation === "save" &&
    concertContract.parse(content).slug !== "julkonsert-2026"
  )
    throw new PublicationError(
      "Konsertens publicerade adress kan inte ändras här.",
      422,
    );
  const publication = store();
  if (operation === "save")
    return {
      state: await publication.save(concertId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") await publication.publish(concertId, expected);
  if (operation === "restore") await publication.restore(concertId, expected);
  try {
    await publication.refresh(concertId, invalidate);
  } catch {
    return {
      state: await publication.read(concertId),
      message:
        "Publiceringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen.",
    };
  }
  return {
    state: await publication.read(concertId),
    message:
      "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
