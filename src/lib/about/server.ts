import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { aboutContract, aboutId } from "./contract";

function store() {
  return publicationStore(authServices().db, "about", aboutContract);
}

export async function readPublishedAbout() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(aboutId);
}

export async function ownerAbout(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(aboutId);
}

export async function mutateAbout(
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
      state: await publication.save(aboutId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") {
    const state = await publication.read(aboutId);
    if (state.version !== expected)
      throw new PublicationError(
        "Innehållet har ändrats. Läs in den senaste versionen.",
      );
    await publication.publish(aboutId, expected);
  }
  try {
    await publication.refresh(aboutId, invalidate);
  } catch {
    return {
      state: await publication.read(aboutId),
      message:
        "Publiceringen är sparad, men uppdatering av den publika sidan väntar.",
    };
  }
  return {
    state: await publication.read(aboutId),
    message:
      "Publiceringen är sparad. Ladda om öppna sidor för att se ändringen.",
  };
}
