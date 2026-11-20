import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ChoirCards } from "@/features/choirs/ChoirCards";
import { JoinBanner } from "@/features/recruitment/JoinBanner";
import { PageTransition } from "@/components/PageTransition";
import { historyRoutes } from "@/features/history/pages";
import type { AboutContent } from "@/features/about/contract";
import type { readPublishedRecruitment } from "@/features/recruitment/server";

type Recruitment = Awaited<ReturnType<typeof readPublishedRecruitment>>;

export function CskAbout({
  content,
  recruitment,
}: {
  content: AboutContent;
  recruitment?: Recruitment;
}) {
  const paragraphs = content.body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <PageTransition pageKey="om-oss">
      <section className="csk-about-hero">
        <div className="container">
          <div className="csk-about-heading">
            <p className="context-label">Om kören</p>
            <h1>En kör att höra till.</h1>
          </div>
          <div className="csk-about-layout">
            <div className="csk-about-copy reading-copy">
              {paragraphs.map((paragraph, index) => (
                <p key={`paragraph-${index}`}>{paragraph}</p>
              ))}
              <Link
                className="csk-history-link"
                href="/om-oss/chalmers-sangkorens-historia/"
              >
                Chalmers Sångkörs historia
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
            <figure className="csk-about-photo">
              <Image
                src="/images/choir-outdoors.webp"
                alt="Sångare från Chalmers Sångkör under ett gemensamt utomhusframträdande."
                fill
                priority
                sizes="(max-width: 800px) 100vw, 50vw"
              />
            </figure>
          </div>
        </div>
      </section>

      <section className="container section csk-about-choirs">
        <div className="section-heading">
          <h2>Hitta din klang.</h2>
          <p>Lär känna våra delkörer och deras historia.</p>
        </div>
        <ChoirCards />
      </section>

      <section className="container section csk-history-index">
        <h2>Fyra historier. En kör.</h2>
        <ul>
          {historyRoutes.map((route) => (
            <li key={route.key}>
              <Link href={`/om-oss/${route.slug}/`}>
                <span>{route.label}</span>
                <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="container banner-container">
        {recruitment && <JoinBanner content={recruitment} />}
      </div>
    </PageTransition>
  );
}
