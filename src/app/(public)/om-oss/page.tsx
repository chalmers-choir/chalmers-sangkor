import type { Metadata } from "next";
import { CskAbout } from "@/features/about/CskAbout";
import { readPublishedAbout } from "@/features/about/server";
import { readPublishedRecruitment } from "@/features/recruitment/server";

export const metadata: Metadata = {
  title: "Om kören",
  description:
    "Lär känna Chalmers Sångkör, våra tre delkörer och en sångartradition som började 1870.",
  alternates: { canonical: "/om-oss/" },
};

export default async function AboutPage() {
  const [content, recruitment] = await Promise.all([
    readPublishedAbout(),
    readPublishedRecruitment(),
  ]);
  return content && <CskAbout content={content} recruitment={recruitment} />;
}
