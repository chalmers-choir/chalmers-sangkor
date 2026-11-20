import { site } from "@/content/site";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ConcertDetail } from "@/features/concerts/ConcertDetail";
import {
  readPublishedConcert,
  readPublishedConcerts,
  readConcertCollections,
} from "@/features/concerts/server";
import { warmPublicImages } from "@/features/media/warm-public";

export async function generateStaticParams() {
  await warmPublicImages();
  return (await readPublishedConcerts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const concert = await readPublishedConcert((await params).slug);
  return concert
    ? {
        title: concert.title,
        description: concert.description,
        alternates: { canonical: `/konserter/${concert.slug}/` },
      }
    : {};
}

export default async function ConcertPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const concert = await readPublishedConcert((await params).slug);
  if (!concert) notFound();
  const { archive } = await readConcertCollections();
  const isPast = archive.some((item) => item.slug === concert.slug);
  const events = concert.performances.map((show) => ({
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: concert.title,
    description: concert.description,
    startDate: show.date,
    url: `${site.url}/konserter/${concert.slug}/`,
    location: {
      "@type": "Place",
      name: concert.venue,
      address: concert.address,
    },
  }));
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(events).replace(/</g, "\\u003c"),
        }}
      />
      <ConcertDetail content={concert} isPast={isPast} />
    </>
  );
}
