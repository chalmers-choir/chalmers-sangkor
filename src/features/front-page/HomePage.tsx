import { readPublishedRecruitment } from "@/features/recruitment/server";
import { readConcertCollections } from "@/features/concerts/server";
import {
  concertPresentation,
  venueList,
} from "@/features/concerts/presentation";
import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/features/media/PublishedImage";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { ChoirCards } from "@/features/choirs/ChoirCards";
import { ConcertFeature } from "@/features/concerts/ConcertFeature";
import { JoinBanner } from "@/features/recruitment/JoinBanner";
import { HomeHero } from "@/features/front-page/HomeHero";
import { AnnouncementPosts } from "@/features/announcements/AnnouncementPosts";
import { readFrontPageAnnouncements } from "@/features/announcements/server";

import type { Concert } from "@/features/concerts/feed";
import type { FrontPageContent } from "@/features/front-page/contract";

export async function HomePage({
  content,
  preview = false,
}: {
  content: FrontPageContent;
  preview?: boolean;
}) {
  const [collections, recruitment, announcements] = await Promise.all([
    readConcertCollections(),
    readPublishedRecruitment(),
    readFrontPageAnnouncements(),
  ]);
  const { featured: concert, upcoming } = collections;
  const sections = {
    announcements: announcements.length > 0 && (
      <AnnouncementPosts announcements={announcements} />
    ),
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
          <ConcertFeature concert={concert} />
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
                <UpcomingDate concert={entry} />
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
        <ActionLink href="/kontakta-oss/" secondary>
          Boka kören
        </ActionLink>
      </section>
    ),
  };
  return (
    <PageTransition pageKey=".">
      <HomeHero
        content={content}
        image={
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
        }
      />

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

function UpcomingDate({ concert }: { concert: Concert }) {
  const { stampDays, stampMonth, locations } = concertPresentation(concert);

  return (
    <p>
      {stampDays} {stampMonth} · {venueList(locations)}
    </p>
  );
}
