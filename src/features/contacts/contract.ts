import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
import { validateImageReference } from "@/features/media/reference";
export type Contact = {
  image: string;
  imageAlt: string;
  imageCredit: string;
  purpose: "booking" | "concert";
  role: string;
  name: string;
  title: string;
  email: string;
  phone: string;
};
export type Contacts = Contact[];
export type ContactsVariant = "normal" | "lucia";
export type ContactsPageContent = {
  contacts: Contacts;
  variant: ContactsVariant;
};
export const contactsId = "contacts:shared";
export function bookingContact(contacts: Contacts) {
  return contacts.find((c) => c.purpose === "booking")!;
}
export const contactsContract: PublicationContract<Contacts> = {
  parse(value) {
    if (!Array.isArray(value) || value.length !== 2)
      throw new PublicationError(
        "Ange en kontakt för bokning och en för konserter.",
        422,
      );
    const contacts = value.map((item): Contact => {
      if (!item || typeof item !== "object")
        throw new PublicationError("Ogiltig kontakt.", 422);
      const c = item as Record<string, unknown>;
      if (c.purpose !== "booking" && c.purpose !== "concert")
        throw new PublicationError("Välj kontaktens ändamål.", 422);
      for (const key of ["name", "email"])
        if (
          typeof c[key] !== "string" ||
          !(c[key] as string).trim() ||
          (c[key] as string).length > 200
        )
          throw new PublicationError("Fyll i alla kontaktfält.", 422);
      if (c.image !== undefined && typeof c.image !== "string")
        throw new PublicationError("Ogiltig bild.", 422);
      const email = (c.email as string).trim();
      if (
        c.phone != null &&
        (typeof c.phone !== "string" || c.phone.length > 200)
      )
        throw new PublicationError("Ogiltigt telefonnummer.", 422);
      const phone = typeof c.phone === "string" ? c.phone.trim() : "";
      if (
        !/^[A-Z0-9.!#$%&'*+/=^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email) ||
        (phone !== "" && !/^\+?[0-9][0-9 ()-]{5,30}$/.test(phone))
      )
        throw new PublicationError(
          "Ange en giltig e-postadress och ett giltigt telefonnummer.",
          422,
        );
      return {
        purpose: c.purpose,
        image: typeof c.image === "string" ? c.image : "",
        imageAlt: typeof c.imageAlt === "string" ? c.imageAlt : "",
        imageCredit: typeof c.imageCredit === "string" ? c.imageCredit : "",
        role:
          c.purpose === "booking"
            ? "Boka ett framträdande"
            : "Konserter & biljetter",
        name: (c.name as string).trim(),
        title: c.purpose === "booking" ? "Gigmästare" : "Konsertmästare",
        email,
        phone,
      };
    });
    if (new Set(contacts.map((c) => c.purpose)).size !== 2)
      throw new PublicationError(
        "Bokning och konserter måste ha varsin kontakt.",
        422,
      );
    return contacts;
  },
  async validateReferences(contacts, tx) {
    for (const contact of contacts)
      if (contact.image) await validateImageReference(contact.image, tx);
  },
};

export const contactsPageContract: PublicationContract<ContactsPageContent> = {
  parse(value) {
    // Older publications stored only the contacts array; keep those in normal mode.
    if (Array.isArray(value))
      return { contacts: contactsContract.parse(value), variant: "normal" };
    if (!value || typeof value !== "object")
      throw new PublicationError("Ogiltigt innehåll för kontaktsidan.", 422);
    const raw = value as Record<string, unknown>;
    if (raw.variant !== "normal" && raw.variant !== "lucia")
      throw new PublicationError("Välj en variant för kontaktsidan.", 422);
    return {
      contacts: contactsContract.parse(raw.contacts),
      variant: raw.variant,
    };
  },
  async validateReferences(content, tx) {
    await contactsContract.validateReferences(content.contacts, tx);
  },
};
