import { contacts } from "./site";
import { contactsContract } from "@/lib/contacts/contract";
export const originalContacts = contactsContract.parse(
  contacts.map((contact, index) => ({
    ...contact,
    purpose: index === 0 ? "booking" : "concert",
  })),
);
