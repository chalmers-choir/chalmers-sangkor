import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerFaqs } from "@/features/faqs/server";
import { AdminAccessError } from "@/lib/auth/server";
import { FaqsEditor } from "@/features/faqs/FaqsEditor";

export default async function FaqsEditorPage() {
  const state = await ownerFaqs(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <FaqsEditor initial={state} />;
}
