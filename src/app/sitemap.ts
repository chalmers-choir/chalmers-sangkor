import type { MetadataRoute } from "next";
import { publicPaths, site } from "@/content/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths.map((path) => ({ url: `${site.url}${path}` }));
}
