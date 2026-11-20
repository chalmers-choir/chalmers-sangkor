import { AdminLink } from "@/components/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerChoir } from "@/features/choirs/server";
import { choirs } from "@/content/site";
import { ChoirAbout } from "@/features/choirs/ChoirAbout";

export const metadata = {
  title: "Förhandsvisning av kör",
  robots: { index: false, follow: false },
};

export default async function ChoirPreview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const state = await ownerChoir(await headers(), id).catch((e) => {
    if (e instanceof AdminAccessError) redirect("/admin/login/");
    throw e;
  });
  const choir = choirs.find((c) => c.id === id)!;
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · {choir.name}</strong>
        <p>Sparat utkast, version {state.version}.</p>
        <AdminLink href={`/admin/choirs/${id}/`}>
          Tillbaka till redigeringen
        </AdminLink>
      </aside>
      <ChoirAbout choir={{ ...choir, ...state.working }} preview />
    </>
  );
}
