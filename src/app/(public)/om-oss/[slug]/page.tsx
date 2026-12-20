import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { choirs } from "@/content/site";
import { readPublishedChoirs } from "@/features/choirs/server";
import { historyPageForSlug, historyRoutes } from "@/features/history/pages";
import { HistoryPage } from "@/features/history/HistoryPage";
import { ChoirAbout } from "@/features/choirs/ChoirAbout";

// Resolve missing pages before streaming commits the HTTP status.
export const instant = false;

export function generateStaticParams() {
  return [
    ...historyRoutes.map((page) => ({ slug: page.slug })),
    ...choirs.map((choir) => ({ slug: choir.aboutSlug })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const history = historyPageForSlug(slug);
  if (history)
    return {
      title: history.title,
      alternates: { canonical: `/om-oss/${slug}/` },
    };
  const choir = choirs.find((c) => c.aboutSlug === slug);
  return {
    title: choir?.name,
    description: choir?.description,
    alternates: { canonical: `/om-oss/${slug}/` },
  };
}

export default async function ChoirPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const history = historyPageForSlug(slug);
  if (history) return <HistoryPage page={history} />;
  const choir = choirs.find((c) => c.aboutSlug === slug);
  if (!choir) notFound();
  await connection();
  const published = (await readPublishedChoirs()).find(
    (c) => c.id === choir.id,
  );
  if (!published) notFound();
  return <ChoirAbout choir={published} />;
}
