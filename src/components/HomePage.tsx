import { readPublishedRecruitment } from "@/lib/recruitment/server";
import { readConcertCollections } from "@/lib/concerts/server";
import { concertPresentation } from "@/lib/concerts/contract";
import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/components/PublishedImage";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { ChoirCards } from "@/components/ChoirCards";
import { ConcertFeature } from "@/components/ConcertFeature";
import { JoinBanner } from "@/components/JoinBanner";
import { HeroMotion } from "@/components/HeroMotion";

import type { FrontPageContent } from "@/lib/front-page/contract";
import { readPublishedContacts } from "@/lib/contacts/server";
import { bookingContact } from "@/lib/contacts/contract";
export async function HomePage({
  content,
  preview = false,
}: {
  content: FrontPageContent;
  preview?: boolean;
}) {
  const [collections, recruitment, contacts] = await Promise.all([
    readConcertCollections(),
    readPublishedRecruitment(),
    readPublishedContacts(),
  ]);
  const { featured: concert, upcoming } = collections;
  const sections = {
    concerts: (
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
    ),
    choirs: (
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
    ),
    recruitment: (
      <div className="container banner-container">
        {recruitment && <JoinBanner content={recruitment} />}
      </div>
    ),
    booking: (
      <section className="booking-strip container">
        <h2>Låt sången bli en del av ditt evenemang.</h2>
        <ActionLink
          href={
            contacts
              ? `mailto:${encodeURIComponent(bookingContact(contacts).email)}?subject=Bokningsf%C3%B6rfr%C3%A5gan`
              : "/kontakta-oss/"
          }
          secondary
        >
          Boka kören
        </ActionLink>
      </section>
    ),
  };
  return (
    <PageTransition pageKey=".">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <HeroMotion title={content.title} />
            <p>{content.description}</p>
            <div className="action-row">
              <ActionLink href={content.primary.href} className="button-light">
                {content.primary.label}
              </ActionLink>
              <Link href={content.secondary.href} className="hero-text-link">
                {content.secondary.label}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-image">
              <PublishedImage
                src={
                  preview
                    ? content.image.replace("/media/", "/api/admin/media/")
                    : content.image
                }
                alt={content.alt}
                style={{
                  objectPosition: `${content.focal.x}% ${content.focal.y}%`,
                }}
                fill
                loading="eager"
                sizes="(max-width: 800px) 100vw, 55vw"
              />
            </div>
            {content.credit && (
              <p className="hero-image-caption">Foto: {content.credit}</p>
            )}
          </div>
        </div>
      </section>

      {content.sections
        .filter((section) => section.visible)
        .map((section) => (
          <div key={section.id} data-home-section={section.id}>
            {sections[section.id]}
          </div>
        ))}
    </PageTransition>
  );
}
