import "server-only";

import { cacheLife } from "next/cache";

import { requireWebsiteOwner } from "@/lib/auth/server";
import { log } from "@/lib/log";
import { websiteRuntime } from "@/lib/runtime";

import type { Period } from "./periods";
import { posthogSettings, readStatistics } from "./posthog";

async function cachedStatistics(period: Period) {
  "use cache";

  const settings = posthogSettings(process.env, websiteRuntime().origin);
  if (!settings) {
    cacheLife("minutes");
    return { status: "not-configured" as const };
  }

  try {
    const statistics = await readStatistics(settings, period);
    cacheLife({ stale: 60, revalidate: 600, expire: 3600 });
    return { status: "ready" as const, statistics };
  } catch (error) {
    log.error("statistics.not_read", { err: error });
    // Soon enough for the next try, without asking PostHog on every click.
    cacheLife({ stale: 0, revalidate: 15, expire: 30 });
    return { status: "failed" as const };
  }
}

export async function ownerStatistics(headers: Headers, period: Period) {
  await requireWebsiteOwner(headers);
  return cachedStatistics(period);
}
