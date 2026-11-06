import { headers } from "next/headers";
import { ownerImages } from "@/lib/media/server";
import { ownerContacts } from "@/lib/contacts/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ContactsEditor } from "./ContactsEditor";
export default async function ContactsEditorPage() {
  const h = await headers();
  const [state, images] = await Promise.all([
    ownerContacts(h),
    ownerImages(h),
  ]).catch((error) => {
    redirectForAdminAccess(error);
  });
  return <ContactsEditor initial={state} images={images} />;
}
