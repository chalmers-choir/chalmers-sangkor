import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { ownerFrontPage } from "@/features/front-page/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerImages } from "@/features/media/server";
import { FrontPageEditor } from "@/features/front-page/FrontPageEditor";

export default async function FrontPageEditorPage() {
  const state = await ownerFrontPage(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  const images = await ownerImages(await headers());
  return <FrontPageEditor initial={state} images={images} />;
}
