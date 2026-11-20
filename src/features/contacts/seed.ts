import { contacts } from "@/content/site";
import { contactsContract } from "@/features/contacts/contract";

export const originalContacts = contactsContract.parse(
  contacts.map((contact, index) => ({
    ...contact,
    purpose: index === 0 ? "booking" : "concert",
  })),
);

export const originalContactsPage = {
  contacts: originalContacts,
  variant: "normal" as const,
};
