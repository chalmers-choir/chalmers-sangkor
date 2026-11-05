import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { choirs } from "@/content/site";
import { readPublishedChoirs } from "@/lib/choirs/server";
import { ChoirDetail } from "@/components/ChoirDetail";
export const dynamicParams = false;
export function generateStaticParams() {
  return choirs.map((choir) => ({ slug: choir.slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const choir = (await readPublishedChoirs()).find((c) => c.slug === slug);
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
  const choir = (await readPublishedChoirs()).find((c) => c.slug === slug);
  if (!choir) notFound();
  return <ChoirDetail choir={choir} />;
}
