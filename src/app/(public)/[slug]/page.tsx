import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AnnouncementPage } from "@/features/announcements/AnnouncementPage";
import { readPublishedAnnouncement } from "@/features/announcements/server";
import { richTextPlain } from "@/lib/rich-text/document";

// Cache Components needs a sample path. Underscores are invalid in real
// slugs, so the build can resolve this path without querying the stack.
export function generateStaticParams() {
  return [{ slug: "__placeholder__" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "__placeholder__") notFound();
  const announcement = await readPublishedAnnouncement(slug);
  if (!announcement) return {};

  return {
    title: announcement.title,
    description:
      announcement.summary || richTextPlain(announcement.body).slice(0, 160),
    alternates: { canonical: `/${announcement.slug}/` },
  };
}

export default async function Announcement({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "__placeholder__") notFound();
  const announcement = await readPublishedAnnouncement(slug);
  if (!announcement) notFound();

  return (
    <AnnouncementPage
      content={announcement}
      publishedAt={announcement.publishedAt}
    />
  );
}
