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

    // Nine small static pages: warm hidden mobile-menu and detail destinations
    // when the browser is idle, without delaying the page the visitor requested.
    const warmRoutes = () => {
      for (const path of publicPaths) {
        router.prefetch(path);
      }
    };
    if ("requestIdleCallback" in window) {
      const idle = window.requestIdleCallback(warmRoutes, { timeout: 1000 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = setTimeout(warmRoutes, 200);
    return () => clearTimeout(timer);
  }, [router]);
  return null;
}
