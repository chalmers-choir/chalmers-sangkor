import { Suspense } from "react";
import { site } from "@/content/site";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ConcertDetail } from "@/components/ConcertDetail";
import {
  readPublishedConcert,
  readConcertCollections,
} from "@/lib/concerts/server";
// New slugs and visibility must resolve before committing a 200 response.
export const instant = false;
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const concert = await readPublishedConcert((await params).slug);
  if (!concert) notFound();
  return concert
    ? {
        title: concert.title,
        description: concert.description,
        alternates: { canonical: `/konserter/${concert.slug}/` },
      }
    : {};
}
async function ConcertPage({ params }: { params: Promise<{ slug: string }> }) {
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

export default function Page(props: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <ConcertPage {...props} />
    </Suspense>
  );
}
