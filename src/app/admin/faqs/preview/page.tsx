import type { Metadata } from "next";
import { AdminLink } from "@/components/admin/AdminLink";
import { ArrowLeft } from "lucide-react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerFaqs } from "@/features/faqs/server";
import { AdminAccessError } from "@/lib/auth/server";
import { RecruitmentPage } from "@/features/recruitment/RecruitmentPage";
import { readPublishedRecruitment } from "@/features/recruitment/server";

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
      <aside className="faq-preview-banner" aria-label="Förhandsvisning">
        <AdminLink href="/admin/faqs/" aria-label="Tillbaka till redigeringen">
          <ArrowLeft aria-hidden="true" />
        </AdminLink>
        <strong>Förhandsvisning</strong>
      </aside>
      {recruitment && (
        <RecruitmentPage content={recruitment} faqEntries={state.working} />
      )}
    </>
  );
}
