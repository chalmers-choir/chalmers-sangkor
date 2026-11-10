import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { choirs } from "@/content/site";
import { readPublishedChoirs } from "@/lib/choirs/server";
import { ChoirDetail } from "@/components/ChoirDetail";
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
  if (!choir) notFound();
  return {
    title: choir?.name,
    description: choir?.description,
    alternates: { canonical: `/om-oss/${slug}/` },
  };
}
async function ChoirPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const choir = (await readPublishedChoirs()).find((c) => c.slug === slug);
  if (!choir) notFound();
  return <ChoirDetail choir={choir} />;
}

export default function Page(props: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <ChoirPage {...props} />
    </Suspense>
  );
}
