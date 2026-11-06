import { headers } from "next/headers";
import { ownerFrontPage } from "@/lib/front-page/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { editorImages } from "@/lib/media/server";
import { FrontPageEditor } from "./FrontPageEditor";
export default async function FrontPageEditorPage() {
  const state = await ownerFrontPage(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  const images = await editorImages(await headers(), "front-page.manage");
  return <FrontPageEditor initial={state} images={images} />;
}
