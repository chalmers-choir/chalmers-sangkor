import { concertCollections } from "@/features/concerts/contract";
import type { Metadata } from "next";
import { PreviewNotice } from "@/components/admin/PreviewNotice";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerConcert } from "@/features/concerts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ConcertDetail } from "@/features/concerts/ConcertDetail";

export const metadata: Metadata = {
  title: "Förhandsvisning av konsert",
  robots: { index: false, follow: false },
};

export default async function ConcertPreview({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  const state = await ownerConcert(await headers(), id).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <PreviewNotice
        title={state.working.title}
        backHref={`/admin/concerts/?id=${encodeURIComponent(state.id)}`}
      >
        Sparat utkast, version {state.version}. Bara denna konsert
        förhandsvisas.
      </PreviewNotice>
      <ConcertDetail
        content={state.working}
        preview
        isPast={concertCollections([state.working]).archive.length > 0}
      />
    </>
  );
}
