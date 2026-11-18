import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { settlePublication } from "@/lib/publication/recovery";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { contactsPageContract, contactsId } from "./contract";
function store() {
  return publicationStore(authServices().db, "contacts", contactsPageContract);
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
    const previous = await publication.read(contactsId);
    const images = await library().list();
    for (const contact of parsed.contacts) {
      const old = previous.working.contacts.find(
        (item) => item.purpose === contact.purpose,
      )!;
      if (contact.image === old.image) {
        contact.imageAlt = old.imageAlt;
        contact.imageCredit = old.imageCredit;
      } else if (!contact.image) {
        contact.imageAlt = "";
        contact.imageCredit = "";
      } else {
        const image = images.find(
          (item) =>
            item.id === imageVersion(contact.image) && !item.deletionPending,
        );
        if (!image)
          throw new PublicationError("Välj en bild ur bildbiblioteket.", 422);
        contact.imageAlt = image.alt;
        contact.imageCredit = image.credit;
      }
    }
    return {
      state: await publication.save(contactsId, expected, parsed),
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
