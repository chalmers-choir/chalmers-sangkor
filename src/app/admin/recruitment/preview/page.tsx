import type { Metadata } from "next";
import { AdminLink } from "@/components/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerRecruitment } from "@/features/recruitment/server";
import { AdminAccessError } from "@/lib/auth/server";
import { RecruitmentPage } from "@/features/recruitment/RecruitmentPage";
import { JoinBanner } from "@/features/recruitment/JoinBanner";

export const metadata: Metadata = {
  title: "Förhandsvisning av rekrytering",
  robots: { index: false, follow: false },
};

export default async function RecruitmentPreview() {
  const state = await ownerRecruitment(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · Rekrytering</strong>
        <p>
          Sparat utkast, version {state.version}. Bara rekryteringen
          förhandsvisas.
        </p>
        <AdminLink href="/admin/recruitment/">
          Tillbaka till redigeringen
        </AdminLink>
      </aside>
      <div className="container banner-container">
        <JoinBanner content={state.working} />
      </div>
      <RecruitmentPage content={state.working} />
    </>
  );
}
