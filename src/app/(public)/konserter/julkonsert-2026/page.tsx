import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ConcertDetail } from "@/components/ConcertDetail";
import { readPublishedConcert } from "@/lib/concerts/server";
export async function generateMetadata(): Promise<Metadata> {
  const concert = await readPublishedConcert();
  return concert
    ? {
        title: concert.title,
        description: concert.description,
        alternates: { canonical: "/konserter/julkonsert-2026/" },
      }
    : {};
}
export default async function ChristmasConcertPage() {
  const concert = await readPublishedConcert();
  if (!concert) notFound();
  return <ConcertDetail content={concert} />;
}
