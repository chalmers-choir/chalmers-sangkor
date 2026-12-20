import type { Metadata } from "next";
import { connection } from "next/server";

import { readPublishedRecruitment } from "@/features/recruitment/server";
import { RecruitmentPage } from "@/features/recruitment/RecruitmentPage";

export const instant = false;

export const metadata: Metadata = {
  title: "Sök till kören",
  description:
    "Hitta din röst i Chalmers Sångkör. Läs om ansökan, repetitioner och våra tre delkörer.",
  alternates: { canonical: "/sok-till-koren/" },
};

export default async function JoinPage() {
  await connection();
  const recruitment = await readPublishedRecruitment();
  return recruitment ? <RecruitmentPage content={recruitment} /> : null;
}
