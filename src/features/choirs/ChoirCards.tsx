import { SharedPhoto } from "@/components/SharedPhoto";
import { PublishedImage } from "@/features/media/PublishedImage";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { readPublishedChoirs } from "@/features/choirs/server";
import { InteractiveCard } from "@/components/InteractiveCard";

export async function ChoirCards() {
  const choirs = await readPublishedChoirs();
  return (
    <div className="choir-grid">
      {choirs.map((choir) => (
        <InteractiveCard key={choir.id}>
          <Link
            href={`/om-oss/${choir.aboutSlug}/`}
            className={`choir-card choir-${choir.id}`}

            transitionTypes={["nav-forward"]}
            key={choir.id}
          >
            <SharedPhoto name={`choir-photo-${choir.id}`}>
              <div className="choir-image">
                <PublishedImage
                  src={choir.image}
                  alt={choir.alt}
                  fill
                  sizes="(max-width: 700px) 100vw, 33vw"
                />
                <span className="choir-monogram" aria-hidden="true">
                  {choir.id.toUpperCase()}
                </span>
              </div>
            </SharedPhoto>
            <div className="choir-card-body">
              <div className="choir-title-row">
                <h3>{choir.name}</h3>
                <ArrowUpRight size={26} aria-hidden="true" />
              </div>
              <p>{choir.description}</p>
              <span className="choir-voices">{choir.voices}</span>
            </div>
          </Link>
        </InteractiveCard>
      ))}
    </div>
  );
}
