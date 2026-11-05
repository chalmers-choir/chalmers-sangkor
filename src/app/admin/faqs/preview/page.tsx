import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerFaqs } from "@/lib/faqs/server";
import { AdminAccessError } from "@/lib/auth/server";
import { RecruitmentPage } from "@/components/RecruitmentPage";
import { readPublishedRecruitment } from "@/lib/recruitment/server";
export const metadata: Metadata = {
  title: "Förhandsvisning av vanliga frågor",
  robots: { index: false, follow: false },
};
export default async function FaqPreview() {
  const state = await ownerFaqs(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  const recruitment = await readPublishedRecruitment();
  return (
    <>
      <aside className="preview-notice">
        <strong>Förhandsvisning · Vanliga frågor</strong>
        <p>
          Sparat utkast, version {state.version}. Körernas publicerade
          repetitionstider visas.
        </p>
        <Link href="/admin/faqs/">Tillbaka till redigeringen</Link>
      </aside>
      {recruitment && (
        <RecruitmentPage content={recruitment} faqEntries={state.working} />
      )}
    </>
  );
}
