import type { Metadata } from "next";
import Link from "@/app/admin/AdminLink";
import { headers } from "next/headers";
import { ownerRecruitment } from "@/lib/recruitment/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { RecruitmentPage } from "@/components/RecruitmentPage";
import { JoinBanner } from "@/components/JoinBanner";
export const metadata: Metadata = {
  title: "Förhandsvisning av rekrytering",
  robots: { index: false, follow: false },
};
export default async function RecruitmentPreview() {
  const state = await ownerRecruitment(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · Rekrytering</strong>
        <p>
          Sparat utkast, version {state.version}. Bara rekryteringen
          förhandsvisas.
        </p>
        <Link href="/admin/recruitment/">Tillbaka till redigeringen</Link>
      </aside>
      <div className="container banner-container">
        <JoinBanner content={state.working} />
      </div>
      <RecruitmentPage content={state.working} />
    </>
  );
}
