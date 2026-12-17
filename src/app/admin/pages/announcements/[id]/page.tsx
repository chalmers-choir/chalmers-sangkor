import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { AnnouncementEditor } from "@/features/announcements/AnnouncementEditor";
import { ownerAnnouncement } from "@/features/announcements/server";
import { ownerImages } from "@/features/media/server";
import { AdminAccessError } from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";

export default async function AnnouncementEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const h = await headers();
  const [state, images] = await Promise.all([
    ownerAnnouncement(h, id),
    ownerImages(h),
  ]).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    if (error instanceof PublicationError && error.status === 404) notFound();
    throw error;
  });

  return <AnnouncementEditor id={id} initial={state} images={images} />;
}
