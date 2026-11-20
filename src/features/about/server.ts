import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { aboutContract, aboutId } from "./contract";

function store() {
  return publicationStore(serverDatabase(), "about", aboutContract);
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
  const outcome = await settlePublication(
    publication,
    aboutId,
    invalidate,
    operation === "publish"
      ? async () => {
          const state = await publication.read(aboutId);
          if (state.version !== expected)
            throw new PublicationError(
              "Innehållet har ändrats. Läs in den senaste versionen.",
            );
          return publication.publish(aboutId, expected);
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
        ? "Publiceringen är sparad, men uppdatering av den publika sidan väntar."
        : "Publiceringen är sparad. Ladda om öppna sidor för att se ändringen.",
  };
}
