import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
export type Contact = {
  purpose: "booking" | "concert";
  role: string;
  name: string;
  title: string;
  email: string;
  phone: string;
};
export type Contacts = Contact[];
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
      for (const key of ["role", "name", "title", "email", "phone"])
        if (
          typeof c[key] !== "string" ||
          !(c[key] as string).trim() ||
          (c[key] as string).length > 200
        )
          throw new PublicationError("Fyll i alla kontaktfält.", 422);
      const email = (c.email as string).trim();
      const phone = (c.phone as string).trim();
      if (
        !/^[A-Z0-9.!#$%&'*+/=^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email) ||
        !/^\+?[0-9][0-9 ()-]{5,30}$/.test(phone)
      )
        throw new PublicationError(
          "Ange en giltig e-postadress och ett giltigt telefonnummer.",
          422,
        );
      return {
        purpose: c.purpose,
        role: (c.role as string).trim(),
        name: (c.name as string).trim(),
        title: (c.title as string).trim(),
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
  async validateReferences() {},
};
