"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { publicPaths } from "@/content/site";

export function NavigationPrefetch() {
  const router = useRouter();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (connection?.saveData || connection?.effectiveType?.includes("2g"))
      return;

    // The site has only nine static pages. Warm every destination immediately
    // after hydration, including the initial page for instant return visits.
    // Keep Next.js's default strategy: it loads the exported static segments.
    for (const path of publicPaths) {
      router.prefetch(path);
    }
  }, [router]);
  return null;
}
