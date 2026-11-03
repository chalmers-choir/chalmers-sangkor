import type { MetadataRoute } from "next";
import { choirs, concert, site } from "@/content/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/om-oss/",
    "/konserter/",
    "/sok-till-koren/",
    "/kontakta-oss/",
    concert.href,
    ...choirs.map((choir) => `/om-oss/${choir.slug}/`),
  ].map((path) => ({ url: `${site.url}${path}` }));
}
