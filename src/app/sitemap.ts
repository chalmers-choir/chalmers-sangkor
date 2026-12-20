import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { publicPaths, site } from "@/content/site";
import { readPublishedAnnouncements } from "@/features/announcements/server";
import { readPublishedConcerts } from "@/features/concerts/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [concerts, announcements] = await Promise.all([
    readPublishedConcerts(),
    readPublishedAnnouncements(),
  ]);
  return [
    ...publicPaths.filter(
      (path) => !path.startsWith("/konserter/") || path === "/konserter/",
    ),
    ...concerts.map((concert) => `/konserter/${concert.slug}/`),
    ...announcements.map((announcement) => `/${announcement.slug}/`),
  ].map((path) => ({ url: `${site.url}${path}` }));
}
