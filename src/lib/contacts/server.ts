import "server-only";
import { contentDatabase } from "@/db/server";
import { cacheLife, cacheTag, io } from "next/cache";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { requireWebsitePermission } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { contactsContract, contactsId } from "./contract";
function store() {
  return publicationStore(contentDatabase(), "contacts", contactsContract);
}
export async function readPublishedContacts() {
  await io();
  return cachedReadPublishedContacts();
}
async function cachedReadPublishedContacts() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return store().published(contactsId);
}
export async function ownerContacts(headers: Headers) {
  await requireWebsitePermission(headers, "contacts.manage");
  return store().read(contactsId);
}
export async function mutateContacts(
  headers: Headers,
  operation: "save" | "publish" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsitePermission(headers, "contacts.manage");
  if (
    !["save", "publish", "refresh"].includes(operation) ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save") {
    const parsed = contactsContract.parse(content);
    const previous = await publication.read(contactsId);
    const images = await library().list();
    for (const contact of parsed) {
      const old = previous.working.find(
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
  if (operation === "publish") await publication.publish(contactsId, expected);
  try {
    await publication.refresh(contactsId, invalidate);
  } catch {
    return {
      state: await publication.read(contactsId),
      message:
        "Publiceringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen.",
    };
  }
  return {
    state: await publication.read(contactsId),
    message:
      "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
