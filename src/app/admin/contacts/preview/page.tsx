import type { Metadata } from "next";
import { AdminLink } from "@/components/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerContacts } from "@/features/contacts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ContactsPage } from "@/features/contacts/ContactsPage";

export const metadata: Metadata = {
  title: "Förhandsvisning av kontakter",
  robots: { index: false, follow: false },
};

export default async function ContactsPreview() {
  const state = await ownerContacts(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · Kontakter</strong>
        <p>
          Sparat utkast, version {state.version}. Bara kontakterna
          förhandsvisas.
        </p>
        <AdminLink href="/admin/contacts/">
          Tillbaka till redigeringen
        </AdminLink>
      </aside>
      <ContactsPage
        contacts={state.working.contacts}
        variant={state.working.variant}
        preview
      />
    </>
  );
}
