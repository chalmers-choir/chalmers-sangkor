import type { MetadataRoute } from "next";
import { publicPaths, site } from "@/content/site";
import { readPublishedConcerts } from "@/features/concerts/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const concerts = await readPublishedConcerts();
  return [
    ...publicPaths.filter(
      (path) => !path.startsWith("/konserter/") || path === "/konserter/",
    ),
    ...concerts.map((concert) => `/konserter/${concert.slug}/`),
  ].map((path) => ({ url: `${site.url}${path}` }));
}
