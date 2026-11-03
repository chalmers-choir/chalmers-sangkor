import { SharedPhoto } from "@/components/SharedPhoto";
import Image from "next/image";
import { MapPin, CalendarDays } from "lucide-react";
import { concert } from "@/content/site";
import { ActionLink } from "@/components/ActionLink";

export function ConcertFeature() {
  return (
    <article className="concert-feature">
      <SharedPhoto name="christmas-concert-photo">
        <div className="concert-feature-image">
          <Image
            src={concert.image}
            alt="Chalmers Sångkör fyller scenen under en julkonsert."
            fill
            sizes="(max-width: 800px) 100vw, 50vw"
          />
          <span className="photo-credit">Foto: {concert.imageCredit}</span>
          <span className="date-stamp">
            <strong>27–28</strong>
            <span>november 2026</span>
          </span>
        </div>
      </SharedPhoto>
      <div className="concert-feature-copy">
        <span className="context-label">Julkonsert 2026</span>
        <h3>{concert.shortTitle}</h3>
        <p>{concert.description}</p>
        <div className="concert-meta">
          <span>
            <MapPin size={18} aria-hidden="true" />
            {concert.venue}, Göteborg
          </span>
          <span>
            <CalendarDays size={18} aria-hidden="true" />
            Tre föreställningar under adventshelgen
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
