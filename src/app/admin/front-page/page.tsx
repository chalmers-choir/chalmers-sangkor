import { headers } from "next/headers";
import { ownerFrontPage } from "@/lib/front-page/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ownerImages } from "@/lib/media/server";
import { FrontPageEditor } from "./FrontPageEditor";
export default async function FrontPageEditorPage() {
  const state = await ownerFrontPage(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  const images = await ownerImages(await headers());
  return <FrontPageEditor initial={state} images={images} />;
}
