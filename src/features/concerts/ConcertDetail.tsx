import { imageAddress, imageVersion } from "@/features/media/contract";
import { SharedPhoto } from "@/components/SharedPhoto";
import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/features/media/PublishedImage";
import { MapPin, Ticket, CalendarDays } from "lucide-react";
import {
  concertPresentation,
  type ConcertContent,
} from "@/features/concerts/contract";
import { PageIntro } from "@/components/PageIntro";
import { TicketLink } from "@/features/concerts/TicketLink";

export function ConcertDetail({
  content,
  preview = false,
  isPast = false,
}: {
  content: ConcertContent;
  preview?: boolean;
  isPast?: boolean;
}) {
  const concert = concertPresentation(content);
  return (
    <PageTransition pageKey={`konserter/${concert.slug}`}>
      <PageIntro
        label="Konsert"
        title={concert.title}
        description={concert.description}
      >
        {!isPast && concert.ticketUrl && (
          <TicketLink
            href={concert.ticketUrl}
            slug={concert.slug}
            placement="detail"
            light
          />
        )}
      </PageIntro>
      <section
        className={`container section event-layout${isPast ? " event-layout-past" : ""}`}
      >
        <div>
          {concert.image && (
            <SharedPhoto name={`concert-${concert.slug}-photo`}>
              <figure className="event-photo">
                <PublishedImage
                  src={
                    preview && imageVersion(concert.image)
                      ? imageAddress(imageVersion(concert.image)!, true)
                      : concert.image
                  }
                  alt={concert.detailAlt}
                  style={{
                    objectPosition: `${concert.detailFocal?.x ?? 50}% ${concert.detailFocal?.y ?? 50}%`,
                  }}
                  width={1024}
                  height={683}
                  sizes="(max-width: 800px) 100vw, 65vw"
                  loading="eager"
                />
                {concert.imageCredit && (
                  <figcaption>Foto: {concert.imageCredit}</figcaption>
                )}
              </figure>
            </SharedPhoto>
          )}
          <div className="reading-copy">
            <h2>Om konserten</h2>
            {concert.longDescription
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>
        </div>
        {!isPast && (
          <aside
            className="event-details"
            aria-label="Praktisk konsertinformation"
          >
            <h2>Praktisk information</h2>
            <div>
              <h3>
                <CalendarDays size={19} aria-hidden="true" />
                Välj föreställning
              </h3>
              {concert.performances.map((show) => (
                <p className="performance" key={show.date}>
                  <time dateTime={show.date}>{show.day}</time>
                  <strong>{show.time}</strong>
                </p>
              ))}
            </div>
            <div>
              <h3>
                <MapPin size={19} aria-hidden="true" />
                Hitta hit
              </h3>
              <p>
                {concert.venue}
                <br />
                {concert.address}
              </p>
            </div>
            {(concert.isFree ||
              concert.prices.length > 0 ||
              concert.paymentNote) && (
              <div>
                <h3>
                  <Ticket size={19} aria-hidden="true" />
                  Biljetter
                </h3>
                {concert.isFree && <p>Fri entré</p>}
                {!concert.isFree && concert.prices.length > 0 && (
                  <dl>
                    {concert.prices.map((price) => (
                      <div key={price.label}>
                        <dt>{price.label}</dt>
                        <dd>{price.price}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {concert.paymentNote && (
                  <p className="small-copy">{concert.paymentNote}</p>
                )}
              </div>
            )}
            {concert.ticketUrl && (
              <TicketLink
                href={concert.ticketUrl}
                slug={concert.slug}
                placement="detail"
              />
            )}
          </aside>
        )}
      </section>
    </PageTransition>
  );
}
