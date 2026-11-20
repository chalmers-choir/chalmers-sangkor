import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { imageAttribution } from "@/features/media/reference";
import { publicationEditor } from "@/lib/publication/editor";

import { contactsId, contactsPageContract } from "./contract";

const editor = publicationEditor({
  kind: "contacts",
  contract: contactsPageContract,
  async prepareDraft(draft, previous, tx) {
    for (const contact of draft.contacts) {
      const saved = previous.contacts.find(
        (item) => item.purpose === contact.purpose,
      )!;
      const attribution = await imageAttribution(tx, contact.image, {
        image: saved.image,
        alt: saved.imageAlt,
        credit: saved.imageCredit,
      });

      contact.imageAlt = attribution.alt;
      contact.imageCredit = attribution.credit;
    }

    return draft;
  },
});

export async function readPublishedContacts() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  return editor.store().published(contactsId);
}

export function ownerContacts(headers: Headers) {
  return editor.readForOwner(headers, contactsId);
}

export function mutateContacts(headers: Headers, input: unknown) {
  return editor.mutate(headers, contactsId, input);
}
