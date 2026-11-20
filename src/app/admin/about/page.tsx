import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerAbout } from "@/features/about/server";
import { AboutEditor } from "@/features/about/AboutEditor";

export default async function AboutEditorPage() {
  const state = await ownerAbout(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <AboutEditor initial={state} />;
}
