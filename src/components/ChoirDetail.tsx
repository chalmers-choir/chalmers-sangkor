import { SharedPhoto } from "@/components/SharedPhoto";
import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/components/PublishedImage";
import Link from "next/link";
import { ActionLink } from "@/components/ActionLink";
import { imageAddress, imageVersion } from "@/lib/media/contract";
import type { readPublishedChoirs } from "@/lib/choirs/server";
type Choir = Awaited<ReturnType<typeof readPublishedChoirs>>[number];
export function ChoirDetail({
  choir,
  preview = false,
}: {
  choir: Choir;
  preview?: boolean;
}) {
  const slug = choir.slug;
  return (
    <PageTransition pageKey={slug}>
      <section className={`choir-detail-intro choir-${choir.id}`}>
        <div className="container">
          <div className="breadcrumbs">
            <Link
              href="/om-oss/"

              transitionTypes={["nav-back"]}
            >
              Om kören
            </Link>
            <span aria-hidden="true">/</span>
            <span>{choir.name}</span>
          </div>
          <div className="choir-detail-title">
            <div>
              <h1>{choir.name}</h1>
              <p>{choir.description}</p>
            </div>
            <span className="large-monogram" aria-hidden="true">
              {choir.id.toUpperCase()}
            </span>
          </div>
          <div className="choir-facts">
            <span>{choir.voices}</span>
            <span>Repetition {choir.day.toLowerCase()}</span>
            <span>Sedan {choir.since}</span>
          </div>
        </div>
      </section>
      <section className="container section history-layout">
        <SharedPhoto name={`choir-photo-${choir.id}`}>
          <figure>
            <PublishedImage
              src={
                preview
                  ? imageAddress(imageVersion(choir.image)!, true)
                  : choir.image
              }
              alt={choir.alt}
              width={1500}
              height={1000}
              loading="eager"
              sizes="(max-width: 800px) 100vw, 50vw"
            />
            {choir.credit && <figcaption>Foto: {choir.credit}</figcaption>}
          </figure>
        </SharedPhoto>
        <div className="reading-copy">
          <h2>Vår historia</h2>
          {choir.history.map((part) => (
            <div key={part.heading}>
              <h3>{part.heading}</h3>
              <p>{part.text}</p>
            </div>
          ))}
          <p className="source-note">{choir.sourceNote}</p>
          <ActionLink href="/sok-till-koren/">
            Vill du sjunga med oss?
          </ActionLink>
        </div>
      </section>
      <section className="container quiet-callout">
        <h2>En del av något större.</h2>
        <ActionLink href="/om-oss/" secondary direction="back">
          Alla våra körer
        </ActionLink>
      </section>
    </PageTransition>
  );
}
