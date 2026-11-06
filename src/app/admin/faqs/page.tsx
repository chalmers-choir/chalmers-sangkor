import { headers } from "next/headers";
import { ownerFaqs } from "@/lib/faqs/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { FaqsEditor } from "./FaqsEditor";
export default async function FaqsEditorPage() {
  const state = await ownerFaqs(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  return <FaqsEditor initial={state} />;
}
