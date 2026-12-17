import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { PreviewNotice } from "@/components/admin/PreviewNotice";
import { AnnouncementPage } from "@/features/announcements/AnnouncementPage";
import { ownerAnnouncement } from "@/features/announcements/server";
import { AdminAccessError } from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";

export const metadata = {
  title: "Förhandsvisning av sida",
  robots: { index: false, follow: false },
};

export default async function AnnouncementPreview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const state = await ownerAnnouncement(await headers(), id).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    if (error instanceof PublicationError && error.status === 404) notFound();
    throw error;
  });

  return (
    <>
      <PreviewNotice
        title={state.working.title}
        backHref={`/admin/pages/announcements/${id}/`}
      >
        Sparat utkast, version {state.version}.
      </PreviewNotice>
      <AnnouncementPage content={state.working} preview />
    </>
  );
}
