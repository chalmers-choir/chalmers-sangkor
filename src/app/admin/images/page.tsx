import { headers } from "next/headers";
import { ownerImages } from "@/lib/media/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ImageLibrary } from "./ImageLibrary";
export default async function ImagesPage() {
  const images = await ownerImages(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  return <ImageLibrary initial={images} />;
}
