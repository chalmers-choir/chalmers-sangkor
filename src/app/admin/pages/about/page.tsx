import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AboutEditor } from "@/features/about/AboutEditor";
import { RecoverAbout } from "@/features/about/RecoverAbout";
import { ownerAbout } from "@/features/about/server";
import { ownerImages } from "@/features/media/server";
import { AdminAccessError } from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";

export default async function AboutEditorPage() {
  const h = await headers();
  const [state, images] = await Promise.all([
    ownerAbout(h).catch((error) => {
      if (error instanceof PublicationError && error.status === 404) {
        return null;
      }
      throw error;
    }),
    ownerImages(h),
  ]).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });

  if (!state) return <RecoverAbout />;
  return <AboutEditor initial={state} images={images} />;
}
