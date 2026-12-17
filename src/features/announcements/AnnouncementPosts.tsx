import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { PublishedImage } from "@/features/media/PublishedImage";
import { richTextPlain } from "@/lib/rich-text/document";

import { publishedDate } from "./contract";
import type { readFrontPageAnnouncements } from "./server";

type Announcement = Awaited<
  ReturnType<typeof readFrontPageAnnouncements>
>[number];

/** The front page's Aktuellt section: one post per current Announcement. */
export function AnnouncementPosts({
  announcements,
}: {
  announcements: Announcement[];
}) {
  return (
    <section
      className="section container announcements"
      aria-labelledby="announcements-heading"
    >
      <div className="section-heading">
        <div>
          <span className="context-label">Aktuellt</span>
          <h2 id="announcements-heading">Just nu i kören.</h2>
        </div>
      </div>
      <ul className="announcement-grid">
        {announcements.map((announcement) => (
          <li key={announcement.slug}>
            <AnnouncementPost announcement={announcement} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AnnouncementPost({ announcement }: { announcement: Announcement }) {
  const { slug, title, image, imageAlt, publishedAt } = announcement;

  return (
    <Link className="announcement-post" href={`/${slug}/`}>
      {image && (
        <div className="announcement-post-image">
          <PublishedImage
            src={image}
            alt={imageAlt}
            fill
            sizes="(max-width: 800px) 100vw, 40vw"
          />
        </div>
      )}
      <div className="announcement-post-body">
        <time dateTime={publishedAt}>{publishedDate(publishedAt)}</time>
        <h3>{title}</h3>
        <p>{postSummary(announcement)}</p>
        <span className="text-link">
          Läs mer
          <ArrowUpRight size={18} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** The owner's summary, or the opening words of the text. */
function postSummary(announcement: Announcement) {
  if (announcement.summary) return announcement.summary;

  const text = richTextPlain(announcement.body);
  if (text.length <= 180) return text;

  return `${text.slice(0, 180).replace(/\s+\S*$/, "")} …`;
}
