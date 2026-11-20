import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerImages } from "@/features/media/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ImageLibrary } from "@/features/media/ImageLibrary";

export default async function ImagesPage() {
  const images = await ownerImages(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <ImageLibrary initial={images} />;
}
