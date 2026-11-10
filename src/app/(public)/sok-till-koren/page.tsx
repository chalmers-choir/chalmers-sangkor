import { Suspense } from "react";
import type { Metadata } from "next";
import { readPublishedRecruitment } from "@/lib/recruitment/server";
import { RecruitmentPage } from "@/components/RecruitmentPage";
export const metadata: Metadata = {
  title: "Sök till kören",
  description:
    "Hitta din röst i Chalmers Sångkör. Läs om ansökan, repetitioner och våra tre delkörer.",
  alternates: { canonical: "/sok-till-koren/" },
};
async function JoinPage() {
  const recruitment = await readPublishedRecruitment();
  return recruitment ? <RecruitmentPage content={recruitment} /> : null;
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <JoinPage />
    </Suspense>
  );
}
