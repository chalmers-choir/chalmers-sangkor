import type { Metadata } from "next";
import { readPublishedContacts } from "@/features/contacts/server";
import { originalContacts } from "@/features/contacts/seed";
import { ContactsPage } from "@/features/contacts/ContactsPage";

export const metadata: Metadata = {
  title: "Boka & kontakta oss",
  description:
    "Boka Chalmers Sångkör till ditt evenemang eller kontakta oss om konserter, biljetter och körlivet.",
  alternates: { canonical: "/kontakta-oss/" },
};

export default async function ContactPage() {
  const page = await readPublishedContacts();
  return (
    <ContactsPage
      contacts={page?.contacts ?? originalContacts}
      variant={page?.variant ?? "normal"}
    />
  );
}
