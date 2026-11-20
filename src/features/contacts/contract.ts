import { z } from "zod";

import { validateImageReference } from "@/features/media/reference";
import { requiredText, schemaContract, text } from "@/lib/publication/contract";
import type { PublicationTransaction } from "@/lib/publication/store";

export const contactsId = "contacts:shared";

/** Role and title are fixed per purpose; the owner edits the person. */
const roles = {
  booking: { role: "Boka ett framträdande", title: "Gigmästare" },
  concert: { role: "Konserter & biljetter", title: "Konsertmästare" },
} as const;

const contactSchema = z
  .object({
    purpose: z.enum(["booking", "concert"], "Välj kontaktens ändamål."),
    name: requiredText(200, "Fyll i alla kontaktfält."),
    email: requiredText(200, "Fyll i alla kontaktfält.").regex(
      /^[A-Z0-9.!#$%&'*+/=^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
      "Ange en giltig e-postadress och ett giltigt telefonnummer.",
    ),
    phone: text(200)
      .refine(
        (phone) => !phone || /^\+?[0-9][0-9 ()-]{5,30}$/.test(phone),
        "Ange en giltig e-postadress och ett giltigt telefonnummer.",
      )
      .nullish()
      .transform((phone) => phone ?? ""),
    image: z.string("Ogiltig bild.").default(""),
    imageAlt: z.string().catch(""),
    imageCredit: z.string().catch(""),
  })
  .transform((contact) => ({ ...contact, ...roles[contact.purpose] }));

export type Contact = z.infer<typeof contactSchema>;
export type Contacts = Contact[];

const contactsSchema = z
  .array(contactSchema)
  .length(2, "Ange en kontakt för bokning och en för konserter.")
  .refine(
    (contacts) => new Set(contacts.map((c) => c.purpose)).size === 2,
    "Bokning och konserter måste ha varsin kontakt.",
  );

const contactsPageSchema = z.preprocess(
  // Older publications stored only the contacts list; show those normally.
  (value) =>
    Array.isArray(value) ? { contacts: value, variant: "normal" } : value,
  z.object({
    contacts: contactsSchema,
    variant: z.enum(["normal", "lucia"], "Välj en variant för kontaktsidan."),
  }),
);

export type ContactsPageContent = z.infer<typeof contactsPageSchema>;
export type ContactsVariant = ContactsPageContent["variant"];

async function validateContactImages(
  contacts: Contacts,
  tx: PublicationTransaction,
) {
  for (const contact of contacts) {
    if (contact.image) await validateImageReference(contact.image, tx);
  }
}

export const contactsContract = schemaContract(
  contactsSchema,
  "Ogiltig kontakt.",
  { validateReferences: validateContactImages },
);

export const contactsPageContract = schemaContract(
  contactsPageSchema,
  "Ogiltigt innehåll för kontaktsidan.",
  {
    validateReferences: (content, tx) =>
      validateContactImages(content.contacts, tx),
  },
);

export function bookingContact(contacts: Contacts) {
  return contacts.find((contact) => contact.purpose === "booking")!;
}
