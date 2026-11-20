import { AdminLink } from "@/components/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CskAbout } from "@/features/about/CskAbout";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerAbout } from "@/features/about/server";

export const metadata = {
  title: "Förhandsvisning av Chalmers Sångkör",
  robots: { index: false, follow: false },
};

export default async function AboutPreview() {
  const state = await ownerAbout(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · Om Chalmers Sångkör</strong>
        <p>Sparat utkast, version {state.version}.</p>
        <AdminLink href="/admin/about/">Tillbaka till redigeringen</AdminLink>
      </aside>
      <CskAbout content={state.working} />
    </>
  );
}
