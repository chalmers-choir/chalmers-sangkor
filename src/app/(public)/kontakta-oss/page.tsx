import { Suspense } from "react";
import type { Metadata } from "next";
import { readPublishedContacts } from "@/lib/contacts/server";
import { originalContacts } from "@/content/contacts-import";
import { ContactsPage } from "@/components/ContactsPage";
export const metadata: Metadata = {
  title: "Boka & kontakta oss",
  description:
    "Boka Chalmers Sångkör till ditt evenemang eller kontakta oss om konserter, biljetter och körlivet.",
  alternates: { canonical: "/kontakta-oss/" },
};
async function ContactPage() {
  return (
    <ContactsPage
      contacts={(await readPublishedContacts()) ?? originalContacts}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <ContactPage />
    </Suspense>
  );
}
