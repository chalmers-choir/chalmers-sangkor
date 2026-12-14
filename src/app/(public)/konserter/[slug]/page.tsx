import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { site } from "@/content/site";
import { ConcertDetail } from "@/features/concerts/ConcertDetail";
import {
  readConcertCollections,
  readPublishedConcert,
  readPublishedConcerts,
} from "@/features/concerts/server";
import { warmPublicImages } from "@/features/media/warm-public";

export async function generateStaticParams() {
  await warmPublicImages();
  const concerts = await readPublishedConcerts();

  // Cache Components needs one param to validate the route; it renders a 404.
  if (!concerts.length) return [{ slug: "ingen-konsert" }];
  return concerts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const concert = await readPublishedConcert((await params).slug);
  if (!concert) return {};

  return {
    title: concert.title,
    description: concert.summary,
    alternates: { canonical: `/konserter/${concert.slug}/` },
  };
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
  const events = concert.performances.map((performance) => ({
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: concert.title,
    description: concert.summary,
    startDate: performance.startsAt,
    url: `${site.url}/konserter/${concert.slug}/`,
    location: {
      "@type": "Place",
      name: performance.location.venue,
      address: performance.location.address,
    },
    ...(concert.image && { image: concert.image.url }),
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(events).replace(/</g, "\\u003c"),
        }}
      />
      <ConcertDetail concert={concert} isPast={isPast} />
    </>
  );
}
