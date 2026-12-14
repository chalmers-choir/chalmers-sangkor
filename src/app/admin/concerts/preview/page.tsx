import type { Metadata } from "next";
import { PreviewNotice } from "@/components/admin/PreviewNotice";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerConcert } from "@/features/concerts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ConcertDetail } from "@/features/concerts/ConcertDetail";
import { previewConcert } from "@/features/concerts/contract";
import { concertCollections } from "@/features/concerts/presentation";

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
  const concert = previewConcert(state.working);

  return (
    <>
      <PreviewNotice
        title={state.working.title}
        backHref={`/admin/concerts/?id=${encodeURIComponent(state.id)}`}
      >
        Sparat utkast, version {state.version}. Bara denna konsert
        förhandsvisas.
      </PreviewNotice>
      {concert.performances.length > 0 ? (
        <ConcertDetail
          concert={concert}
          isPast={concertCollections([concert]).archive.length > 0}
        />
      ) : (
        <p className="container section">
          Lägg till en föreställning för att förhandsvisa konserten.
        </p>
      )}
    </>
  );
}
