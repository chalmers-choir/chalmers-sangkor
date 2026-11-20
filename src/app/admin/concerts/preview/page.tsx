import { concertCollections } from "@/features/concerts/contract";
import type { Metadata } from "next";
import { AdminLink } from "@/components/admin/AdminLink";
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
      <aside className="preview-notice">
        <strong>Förhandsvisning · {state.working.title}</strong>
        <p>
          Sparat utkast, version {state.version}. Bara denna konsert
          förhandsvisas.
        </p>
        <AdminLink href={`/admin/concerts/?id=${encodeURIComponent(state.id)}`}>
          Tillbaka till redigeringen
        </AdminLink>
      </aside>
      <ConcertDetail
        content={state.working}
        preview
        isPast={concertCollections([state.working]).archive.length > 0}
      />
    </>
  );
}
