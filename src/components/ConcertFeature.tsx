import { SharedPhoto } from "@/components/SharedPhoto";
import Image from "next/image";
import { MapPin, CalendarDays } from "lucide-react";
import {
  concertPresentation,
  type ConcertContent,
} from "@/lib/concerts/contract";
import { ActionLink } from "@/components/ActionLink";

export function ConcertFeature({ content }: { content: ConcertContent }) {
  const concert = concertPresentation(content);
  return (
    <article className="concert-feature">
      <SharedPhoto name="christmas-concert-photo">
        <div className="concert-feature-image">
          <Image
            src={concert.image}
            alt={concert.featureAlt}
            unoptimized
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
      <div className="concert-feature-copy">
        <span className="context-label">{concert.label}</span>
        <h3>{concert.shortTitle}</h3>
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
          <ActionLink href={concert.ticketUrl} external>
            Köp biljetter
          </ActionLink>
          <ActionLink href={concert.href} secondary direction="forward">
            Om konserten
          </ActionLink>
        </div>
      </div>
    </article>
  );
}
