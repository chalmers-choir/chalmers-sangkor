import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AnnouncementPage } from "@/features/announcements/AnnouncementPage";
import {
  readPublishedAnnouncement,
  readPublishedAnnouncements,
} from "@/features/announcements/server";
import { richTextPlain } from "@/lib/rich-text/document";

export async function generateStaticParams() {
  const announcements = await readPublishedAnnouncements();

  // Cache Components needs one param to validate the route; it renders a 404.
  if (!announcements.length) return [{ slug: "ingen-sida" }];
  return announcements.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const announcement = await readPublishedAnnouncement((await params).slug);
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
  const announcement = await readPublishedAnnouncement((await params).slug);
  if (!announcement) notFound();

  return (
    <AnnouncementPage
      content={announcement}
      publishedAt={announcement.publishedAt}
    />
  );
}
