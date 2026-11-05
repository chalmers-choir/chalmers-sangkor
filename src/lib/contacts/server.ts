import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { library } from "@/lib/media/server";
import { imageVersion } from "@/lib/media/contract";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { publicationTag, publishedContentTag } from "@/lib/publication/cache";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { contactsContract, contactsId } from "./contract";
function store() {
  return publicationStore(authServices().db, "contacts", contactsContract);
}
export async function readPublishedContacts() {
  return publishedContacts();
}
async function publishedContacts() {
  "use cache";
  cacheLife("hours");
  cacheTag(publishedContentTag, publicationTag("contacts"));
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
  revalidateTag(publishedContentTag, "max");
  revalidateTag(publicationTag("contacts"), "max");
  return {
    state: await publication.read(contactsId),
    message:
      "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
