import { CalendarDays, MapPin } from "lucide-react";

import { ActionLink } from "@/components/ActionLink";
import { SharedPhoto } from "@/components/SharedPhoto";
import { PublishedImage } from "@/features/media/PublishedImage";

import type { Concert } from "./feed";
import { concertPresentation } from "./presentation";
import { TicketLink } from "./TicketLink";

const choirNames = { mk: "Manskören", dk: "Damkören", kk: "Kammarkören" };

/** "Vasaaulan, Göteborg", or every venue when the Performances move around. */
function place(locations: Concert["performances"][number]["location"][]) {
  if (locations.length > 1) {
    return locations.map((location) => location.venue).join(" · ");
  }

  const [{ venue, address }] = locations;
  const city = address.split(",").at(-1)?.trim();
  return city && city !== address ? `${venue}, ${city}` : venue;
}

export function ConcertFeature({ concert: input }: { concert: Concert }) {
  const concert = concertPresentation(input);
  const { image } = concert;

  return (
    <article
      className={`concert-feature${image ? "" : " concert-without-image"}`}
    >
      {image && (
        <SharedPhoto name={`concert-${concert.slug}-photo`}>
          <div className="concert-feature-image">
            <PublishedImage
              src={image.url}
              alt={image.alt}
              style={{
                objectPosition: `${image.focalPoint.x}% ${image.focalPoint.y}%`,
              }}
              fill
              sizes="(max-width: 800px) 100vw, 50vw"
            />
            {image.credit && (
              <span className="photo-credit">Foto: {image.credit}</span>
            )}
            <span className="date-stamp">
              <strong>{concert.stampDays}</strong>
              <span>{concert.stampMonth}</span>
            </span>
          </div>
        </SharedPhoto>
      )}
      <div className="concert-feature-copy">
        {concert.subchoirs.length > 0 && (
          <div
            className="concert-choir-dots"
            role="img"
            aria-label={`Medverkande körer: ${concert.subchoirs.map((choir) => choirNames[choir]).join(", ")}`}
          >
            {concert.subchoirs.map((choir) => (
              <span
                key={choir}
                className={`concert-choir-dot concert-choir-dot-${choir}`}
              />
            ))}
          </div>
        )}
        <span className="context-label">Konsert</span>
        <h3>{concert.title}</h3>
        {!image && (
          <p>
            {concert.stampDays} {concert.stampMonth}
          </p>
        )}
        <p>{concert.summary}</p>
        <div className="concert-meta">
          <span>
            <MapPin size={18} aria-hidden="true" />
            {place(concert.locations)}
          </span>
          <span>
            <CalendarDays size={18} aria-hidden="true" />
            {concert.featureSummary}
          </span>
          {concert.freeEntry && <span>Fri entré</span>}
        </div>
        <div className="action-row">
          {concert.bookingUrl && (
            <TicketLink
              href={concert.bookingUrl}
              slug={concert.slug}
              placement="list"
            />
          )}
          <ActionLink href={concert.href} secondary direction="forward">
            Om konserten
          </ActionLink>
        </div>
      </div>
    </article>
  );
}
