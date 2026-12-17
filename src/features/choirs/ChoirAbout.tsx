import { SharedPhoto } from "@/components/SharedPhoto";
import { PublishedImage } from "@/features/media/PublishedImage";
import { PageTransition } from "@/components/PageTransition";
import Link from "next/link";
import { ActionLink } from "@/components/ActionLink";
import { RichText } from "@/components/RichText";
import { isEmptyRichText } from "@/lib/rich-text/document";
import { imageAddress, imageVersion } from "@/features/media/contract";
import type { readPublishedChoirs } from "@/features/choirs/server";

type Choir = Awaited<ReturnType<typeof readPublishedChoirs>>[number];

export function ChoirAbout({
  choir,
  preview = false,
}: {
  choir: Choir;
  preview?: boolean;
}) {
  return (
    <PageTransition pageKey={choir.aboutSlug}>
      <article className={`choir-about choir-${choir.id}`}>
        <header className="container choir-about-heading">
          <Link className="archive-back" href="/om-oss/">
            Om kören
          </Link>
          <h1>{choir.name}</h1>
        </header>
        <section className="container choir-about-layout">
          <div className="choir-about-copy">
            <section className="choir-about-section">
              <h2>Om {choir.name}</h2>
              {isEmptyRichText(choir.longDescription) ? (
                <p>{choir.description}</p>
              ) : (
                <RichText document={choir.longDescription} preview={preview} />
              )}
              <dl className="choir-facts">
                <div>
                  <dt>Stämmor</dt>
                  <dd>{choir.voices}</dd>
                </div>
                <div>
                  <dt>Repetition</dt>
                  <dd>{choir.day.toLowerCase()}</dd>
                </div>
                <div>
                  <dt>Sedan</dt>
                  <dd>{choir.since}</dd>
                </div>
              </dl>
            </section>
            <section
              className={`choir-about-section choir-conductor-section${
                choir.conductorImage ? " has-image" : ""
              }`}
            >
              <div className="choir-conductor-copy">
                <h2>Dirigenten</h2>
                {choir.conductorName && <h3>{choir.conductorName}</h3>}
                {!isEmptyRichText(choir.conductorAbout) ? (
                  <RichText document={choir.conductorAbout} preview={preview} />
                ) : (
                  !choir.conductorName && (
                    <p>Presentation av dirigenten läggs till här.</p>
                  )
                )}
              </div>
              {choir.conductorImage && (
                <figure className="choir-conductor-photo">
                  <SharedPhoto name={`conductor-photo-${choir.id}`}>
                    <div className="choir-conductor-photo-frame">
                      <PublishedImage
                        src={
                          preview
                            ? imageAddress(
                                imageVersion(choir.conductorImage)!,
                                true,
                              )
                            : choir.conductorImage
                        }
                        alt={
                          choir.conductorImageAlt ||
                          `Dirigenten för ${choir.name}`
                        }
                        fill
                        loading="eager"
                        sizes="(max-width: 800px) 35vw, 180px"
                      />
                    </div>
                  </SharedPhoto>
                  {choir.conductorImageCredit && (
                    <figcaption>Foto: {choir.conductorImageCredit}</figcaption>
                  )}
                </figure>
              )}
            </section>
            <div className="choir-about-actions">
              <Link className="text-link" href={`/om-oss/${choir.slug}/`}>
                Läs körens historia
              </Link>
              <ActionLink href="/sok-till-koren/">Sjung med oss</ActionLink>
            </div>
          </div>
          <figure className="choir-about-photo">
            <SharedPhoto name={`choir-photo-${choir.id}`}>
              <div className="choir-about-photo-frame">
                <PublishedImage
                  src={
                    preview
                      ? imageAddress(imageVersion(choir.image)!, true)
                      : choir.image
                  }
                  alt={choir.alt}
                  fill
                  loading="eager"
                  sizes="(max-width: 800px) 100vw, 50vw"
                />
              </div>
            </SharedPhoto>
            {choir.credit && <figcaption>Foto: {choir.credit}</figcaption>}
          </figure>
        </section>
      </article>
    </PageTransition>
  );
}
