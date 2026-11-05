import { SharedPhoto } from "@/components/SharedPhoto";
import { PublishedImage } from "@/components/PublishedImage";
import { MapPin, CalendarDays } from "lucide-react";
import {
  concertPresentation,
  type ConcertContent,
} from "@/lib/concerts/contract";
import { ActionLink } from "@/components/ActionLink";

export function ConcertFeature({ content }: { content: ConcertContent }) {
  const concert = concertPresentation(content);
  return (
    <article
      className={`concert-feature${concert.image ? "" : " concert-without-image"}`}
    >
      {concert.image && (
        <SharedPhoto name={`concert-${concert.slug}-photo`}>
          <div className="concert-feature-image">
            <PublishedImage
              src={concert.image}
              alt={concert.featureAlt}
              style={{
                objectPosition: `${concert.featureFocal?.x ?? 50}% ${concert.featureFocal?.y ?? 50}%`,
              }}
              fill
              sizes="(max-width: 800px) 100vw, 50vw"
            />
            {concert.imageCredit && (
              <span className="photo-credit">Foto: {concert.imageCredit}</span>
            )}
            <span className="date-stamp">
              <strong>{concert.stampDays}</strong>
              <span>{concert.stampMonth}</span>
            </span>
          </div>
        </SharedPhoto>
      )}
      <div className="concert-feature-copy">
        <span className="context-label">Konsert</span>
        <h3>{concert.title}</h3>
        {!concert.image && (
          <p>
            {concert.stampDays} {concert.stampMonth}
          </p>
        )}
        <p>{concert.description}</p>
        <div className="concert-meta">
          <span>
            <MapPin size={18} aria-hidden="true" />
            {concert.venue}, {concert.address.split(",").at(-1)?.trim()}
          </span>
          <span>
            <CalendarDays size={18} aria-hidden="true" />
            {concert.featureSummary}
          </span>
        </div>
        <div className="action-row">
          {concert.ticketUrl && (
            <ActionLink href={concert.ticketUrl} external>
              Köp biljetter
            </ActionLink>
          )}
          <ActionLink href={concert.href} secondary direction="forward">
            Om konserten
          </ActionLink>
        </div>
      </div>
    </article>
  );
}
