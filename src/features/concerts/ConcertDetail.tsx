import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { Fragment } from "react";

import { PageIntro } from "@/components/PageIntro";
import { PageTransition } from "@/components/PageTransition";
import { SharedPhoto } from "@/components/SharedPhoto";
import { PublishedImage } from "@/features/media/PublishedImage";

import type { Concert } from "./feed";
import {
  concertPresentation,
  locationKey,
  type PresentedConcert,
} from "./presentation";
import { TicketLink } from "./TicketLink";

export function ConcertDetail({
  concert: input,
  isPast = false,
}: {
  concert: Concert;
  isPast?: boolean;
}) {
  const concert = concertPresentation(input);

  return (
    <PageTransition pageKey={`konserter/${concert.slug}`}>
      <PageIntro
        label="Konsert"
        title={concert.title}
        description={concert.summary}
      >
        {!isPast && concert.bookingUrl && (
          <TicketLink
            href={concert.bookingUrl}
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
          <ConcertPhoto concert={concert} />
          <div className="reading-copy">
            <h2>Om konserten</h2>
            {concert.body
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>
          <ConcertPoster concert={concert} />
        </div>
        {!isPast && <PracticalDetails concert={concert} />}
      </section>
    </PageTransition>
  );
}

function ConcertPhoto({ concert }: { concert: PresentedConcert }) {
  const { image } = concert;
  if (!image) return null;

  return (
    <SharedPhoto name={`concert-${concert.slug}-photo`}>
      <figure className="event-photo">
        <PublishedImage
          src={image.url}
          alt={image.alt}
          style={{
            objectPosition: `${image.focalPoint.x}% ${image.focalPoint.y}%`,
          }}
          width={image.width}
          height={image.height}
          sizes="(max-width: 800px) 100vw, 65vw"
          loading="eager"
        />
        {image.credit && <figcaption>Foto: {image.credit}</figcaption>}
      </figure>
    </SharedPhoto>
  );
}

/** The whole poster, linking to it in full size. */
function ConcertPoster({ concert }: { concert: PresentedConcert }) {
  const { poster, title } = concert;
  if (!poster) return null;

  return (
    <a
      className="event-poster"
      href={poster.url}
      target="_blank"
      rel="noopener"
    >
      <PublishedImage
        src={poster.url}
        alt={`Affisch för ${title}`}
        width={poster.width}
        height={poster.height}
        sizes="(max-width: 480px) 100vw, 420px"
      />
    </a>
  );
}

function PracticalDetails({ concert }: { concert: PresentedConcert }) {
  const severalPlaces = concert.locations.length > 1;

  return (
    <aside className="event-details" aria-label="Praktisk konsertinformation">
      <h2>Praktisk information</h2>
      <div>
        <h3>
          <CalendarDays size={19} aria-hidden="true" />
          Välj föreställning
        </h3>
        {concert.performances.map((performance) => (
          <p className="performance" key={performance.startsAt}>
            <time dateTime={performance.startsAt}>{performance.day}</time>
            <strong>{performance.time}</strong>
            {severalPlaces && <span>{performance.location.venue}</span>}
          </p>
        ))}
      </div>
      <div>
        <h3>
          <MapPin size={19} aria-hidden="true" />
          Hitta hit
        </h3>
        {concert.locations.map((location) => (
          <Fragment key={locationKey(location)}>
            <p>
              {location.venue}
              <br />
              {location.address}
            </p>
            {location.directions && (
              <p className="small-copy event-directions">
                {location.directions}
              </p>
            )}
          </Fragment>
        ))}
      </div>
      <Admission concert={concert} />
      {concert.bookingUrl && (
        <TicketLink
          href={concert.bookingUrl}
          slug={concert.slug}
          placement="detail"
        />
      )}
    </aside>
  );
}

function Admission({ concert }: { concert: PresentedConcert }) {
  const hasPrices = !concert.freeEntry && concert.prices.length > 0;
  if (!concert.freeEntry && !hasPrices && !concert.paymentNote) return null;

  return (
    <div>
      <h3>
        <Ticket size={19} aria-hidden="true" />
        Biljetter
      </h3>
      {concert.freeEntry && <p>Fri entré</p>}
      {hasPrices && (
        <dl>
          {concert.prices.map((price) => (
            <div key={price.name}>
              <dt>{price.name}</dt>
              <dd>
                {price.online}
                {price.door && <small>{` · ${price.door} i dörren`}</small>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {concert.paymentNote && (
        <p className="small-copy">{concert.paymentNote}</p>
      )}
    </div>
  );
}
