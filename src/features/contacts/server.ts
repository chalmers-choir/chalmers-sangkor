import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { imageAttribution } from "@/features/media/reference";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { contactsPageContract, contactsId } from "./contract";
function store() {
  return publicationStore(serverDatabase(), "contacts", contactsPageContract);
}
export async function readPublishedContacts() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(contactsId);
}
export async function ownerContacts(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(contactsId);
}
export async function mutateContacts(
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
  if (operation === "save") {
    const parsed = contactsPageContract.parse(content);
    return {
      state: await publication.savePrepared(
        contactsId,
        expected,
        async (previous, tx) => {
          for (const contact of parsed.contacts) {
            const old = previous.contacts.find(
              (item) => item.purpose === contact.purpose,
            )!;
            const attribution = await imageAttribution(tx, contact.image, {
              image: old.image,
              alt: old.imageAlt,
              credit: old.imageCredit,
            });
            contact.imageAlt = attribution.alt;
            contact.imageCredit = attribution.credit;
          }
          return parsed;
        },
      ),
      message: "Utkast sparat.",
    };
  }
  const outcome = await settlePublication(
    publication,
    contactsId,
    invalidate,
    operation === "publish"
      ? () => publication.publish(contactsId, expected)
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
