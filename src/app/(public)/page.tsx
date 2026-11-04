import { readPublishedRecruitment } from "@/lib/recruitment/server";
import { readPublishedConcerts } from "@/lib/concerts/server";
import {
  concertCollections,
  concertPresentation,
} from "@/lib/concerts/contract";
import { PageTransition } from "@/components/PageTransition";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { ChoirCards } from "@/components/ChoirCards";
import { ConcertFeature } from "@/components/ConcertFeature";
import { JoinBanner } from "@/components/JoinBanner";
import { HeroMotion } from "@/components/HeroMotion";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [concerts, recruitment] = await Promise.all([
    readPublishedConcerts(),
    readPublishedRecruitment(),
  ]);
  const { featured: concert, upcoming } = concertCollections(concerts);
  return (
    <PageTransition pageKey=".">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <HeroMotion />
            <p>
              Över hundra röster. Tre körer. En kärlek till musiken som för oss
              samman, på och utanför scenen.
            </p>
            <div className="action-row">
              <ActionLink href="/konserter/" className="button-light">
                Upplev oss live
              </ActionLink>
              <Link href="/sok-till-koren/" className="hero-text-link">
                Sjung med oss
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-image">
              <Image
                src="/images/choir-outdoors.webp"
                alt="Chalmers Sångkör sjunger tillsammans under Valborg i Göteborg."
                fill
                priority
                sizes="(max-width: 800px) 100vw, 55vw"
              />
            </div>
            <p className="hero-image-caption">Foto: Eric Ljungberg / CFFC</p>
          </div>
        </div>
      </section>
      <section className="section container" aria-labelledby="concert-heading">
        <div className="section-heading">
          <div>
            <span className="context-label">Vi ses i publiken</span>
            <h2 id="concert-heading">
              {upcoming.length
                ? "Nästa möte med musiken."
                : "Nya möten med musiken kommer snart."}
            </h2>
          </div>
          <Link href="/konserter/" className="text-link">
            Våra konserter
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {concert ? (
          <ConcertFeature content={concert} />
        ) : (
          <p>
            Nya konsertdatum kommer snart.{" "}
            <Link href="/konserter/">Se tidigare konserter i arkivet →</Link>
          </p>
        )}
        {upcoming.length > 1 && (
          <ul className="concert-upcoming-links">
            {upcoming.slice(1).map((entry) => (
              <li key={entry.slug}>
                <Link className="text-link" href={`/konserter/${entry.slug}/`}>
                  {entry.title}
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
                <p>
                  {concertPresentation(entry).stampDays}{" "}
                  {concertPresentation(entry).stampMonth} · {entry.venue}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        className="section choir-section"
        aria-labelledby="choirs-heading"
      >
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="context-label">Chalmers Sångkör</span>
              <h2 id="choirs-heading">Tre klanger. Samma hjärta.</h2>
            </div>
            <p>
              Olika stämmor och egna uttryck.
              <br />
              Tillsammans är vi Chalmers Sångkör.
            </p>
          </div>
          <ChoirCards />
          <div className="choir-section-bottom">
            <p>En del av Chalmers. En del av Göteborg. Sedan 1870.</p>
            <Link href="/om-oss/" className="text-link">
              Lär känna oss
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      <div className="container banner-container">
        {recruitment && <JoinBanner content={recruitment} />}
      </div>
      <section className="booking-strip container">
        <h2>Låt sången bli en del av ditt evenemang.</h2>
        <ActionLink href="/kontakta-oss/" secondary>
          Boka kören
        </ActionLink>
      </section>
    </PageTransition>
  );
}
