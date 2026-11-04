import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerContacts } from "@/lib/contacts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ContactsEditor } from "./ContactsEditor";
export default async function ContactsEditorPage() {
  const state = await ownerContacts(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <ContactsEditor initial={state} />;
}
