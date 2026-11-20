import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerImages } from "@/features/media/server";
import { ownerContacts } from "@/features/contacts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ContactsEditor } from "@/features/contacts/ContactsEditor";

export default async function ContactsEditorPage() {
  const h = await headers();
  const [state, images] = await Promise.all([
    ownerContacts(h),
    ownerImages(h),
  ]).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <ContactsEditor initial={state} images={images} />;
}
