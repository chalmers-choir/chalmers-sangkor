import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerAbout } from "@/features/about/server";
import { AboutEditor } from "@/features/about/AboutEditor";
import { RecoverAbout } from "@/features/about/RecoverAbout";
import { PublicationError } from "@/lib/publication/store";

export default async function AboutEditorPage() {
  const state = await ownerAbout(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    if (error instanceof PublicationError && error.status === 404) return null;
    throw error;
  });
  if (!state) return <RecoverAbout />;
  return <AboutEditor initial={state} />;
}
