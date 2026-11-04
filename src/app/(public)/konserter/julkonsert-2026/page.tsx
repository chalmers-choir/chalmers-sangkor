import { SharedPhoto } from "@/components/SharedPhoto";
import { PageTransition } from "@/components/PageTransition";
import type { Metadata } from "next";
import Image from "next/image";
import { MapPin, Ticket, CalendarDays } from "lucide-react";
import { concert } from "@/content/site";
import { PageIntro } from "@/components/PageIntro";
import { ActionLink } from "@/components/ActionLink";

export const metadata: Metadata = {
  title: concert.title,
  description: concert.description,
  alternates: { canonical: concert.href },
};
export default function ChristmasConcertPage() {
  return (
    <PageTransition pageKey="konserter/julkonsert-2026">
      <PageIntro
        label="Julkonsert 2026"
        title="Välkommen in i julvärmen."
        description={concert.description}
      >
        <ActionLink href={concert.ticketUrl} external className="button-light">
          Köp biljetter
        </ActionLink>
      </PageIntro>
      <section className="container section event-layout">
        <div>
          <SharedPhoto name="christmas-concert-photo">
            <figure className="event-photo">
              <Image
                src={concert.image}
                alt="Chalmers Sångkör på scen under sin julkonsert."
                width={1024}
                height={683}
                sizes="(max-width: 800px) 100vw, 65vw"
                priority
              />
              <figcaption>Foto: {concert.imageCredit}</figcaption>
            </figure>
          </SharedPhoto>
          <div className="reading-copy">
            <h2>Tre körer. En julkonsert.</h2>
            <p>
              Chalmers Sångkör samlar Kammarkören, Manskören och Damkören i
              Vasaaulan under adventshelgen. Tillsammans sjunger vi
              traditionella julsånger och verk som kanske blir dina nya
              favoriter.
            </p>
            <p>
              Konserten leds av Mathias Harms, Maria Karlsson och Lara
              Willewaldt. Ta med någon du tycker om och låt julen börja med
              musik.
            </p>
          </div>
        </div>
        <aside
          className="event-details"
          aria-label="Praktisk konsertinformation"
        >
          <h2>Din kväll med oss</h2>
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
            <p className="small-copy">
              Biljetter kan också köpas i dörren med Swish eller kontanter.
            </p>
          </div>
          <ActionLink href={concert.ticketUrl} external>
            Köp biljetter hos Nortic
          </ActionLink>
        </aside>
      </section>
    </PageTransition>
  );
}
