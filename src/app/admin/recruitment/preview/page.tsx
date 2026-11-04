import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerRecruitment } from "@/lib/recruitment/server";
import { AdminAccessError } from "@/lib/auth/server";
import { RecruitmentPage } from "@/components/RecruitmentPage";
import { JoinBanner } from "@/components/JoinBanner";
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
        <Link href="/admin/recruitment/" prefetch={false}>
          Tillbaka till redigeringen
        </Link>
      </aside>
      <div className="container banner-container">
        <JoinBanner content={state.working} />
      </div>
      <RecruitmentPage content={state.working} />
    </>
  );
}
