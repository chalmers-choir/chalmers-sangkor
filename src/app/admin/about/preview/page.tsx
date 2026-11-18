import Link from "@/app/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CskAbout } from "@/components/CskAbout";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerAbout } from "@/lib/about/server";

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
        <Link href="/admin/about/">Tillbaka till redigeringen</Link>
      </aside>
      <CskAbout content={state.working} />
    </>
  );
}
