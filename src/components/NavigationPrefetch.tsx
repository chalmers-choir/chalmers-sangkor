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

    // Warm the bounded public route inventory after hydration. Admin routes
    // never join this inventory, and this component only mounts publicly.
    for (const path of publicPaths.filter(
      (path) => path === "/konserter/" || !path.startsWith("/konserter/"),
    )) {
      router.prefetch(path);
    }
  }, [router]);
  return null;
}
