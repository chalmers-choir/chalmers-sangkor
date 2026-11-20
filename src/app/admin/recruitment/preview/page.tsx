import type { Metadata } from "next";
import { PreviewNotice } from "@/components/admin/PreviewNotice";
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
      <PreviewNotice title="Rekrytering" backHref="/admin/recruitment/">
        Sparat utkast, version {state.version}. Bara rekryteringen
        förhandsvisas.
      </PreviewNotice>
      <div className="container banner-container">
        <JoinBanner content={state.working} />
      </div>
      <RecruitmentPage content={state.working} />
    </>
  );
}
