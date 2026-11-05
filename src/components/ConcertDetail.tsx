import { imageAddress, imageVersion } from "@/lib/media/contract";
import { SharedPhoto } from "@/components/SharedPhoto";
import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/components/PublishedImage";
import { MapPin, Ticket, CalendarDays } from "lucide-react";
import {
  concertPresentation,
  type ConcertContent,
} from "@/lib/concerts/contract";
import { PageIntro } from "@/components/PageIntro";
import { ActionLink } from "@/components/ActionLink";

export function ConcertDetail({
  content,
  preview = false,
}: {
  content: ConcertContent;
  preview?: boolean;
}) {
  const concert = concertPresentation(content);
  return (
    <PageTransition pageKey={`konserter/${concert.slug}`}>
      <PageIntro
        label="Konsert"
        title={concert.title}
        description={concert.description}
      >
        {concert.ticketUrl && (
          <ActionLink
            href={concert.ticketUrl}
            external
            className="button-light"
          >
            Köp biljetter
          </ActionLink>
        )}
      </PageIntro>
      <section className="container section event-layout">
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
          <div>
            <h3>
              <Ticket size={19} aria-hidden="true" />
              Biljetter
            </h3>
            <dl>
              {concert.prices.map((price) => (
                <div key={price.label}>
                  <dt>{price.label}</dt>
                  <dd>{price.price}</dd>
                </div>
              ))}
            </dl>
            <p className="small-copy">{concert.paymentNote}</p>
          </div>
          {concert.ticketUrl && (
            <ActionLink href={concert.ticketUrl} external>
              Köp biljetter
            </ActionLink>
          )}
        </aside>
      </section>
    </PageTransition>
  );
}
