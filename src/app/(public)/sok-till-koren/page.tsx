import type { Metadata } from "next";
import { readPublishedRecruitment } from "@/features/recruitment/server";
import { RecruitmentPage } from "@/features/recruitment/RecruitmentPage";

export const metadata: Metadata = {
  title: "Sök till kören",
  description:
    "Hitta din röst i Chalmers Sångkör. Läs om ansökan, repetitioner och våra tre delkörer.",
  alternates: { canonical: "/sok-till-koren/" },
};

export default async function JoinPage() {
  const recruitment = await readPublishedRecruitment();
  return recruitment ? <RecruitmentPage content={recruitment} /> : null;
}
