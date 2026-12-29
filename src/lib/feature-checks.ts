import type { ApplicationRuntime } from "@chalmers-choir/runtime";
import { StorageError } from "@chalmers-choir/storage";
import {
  answers,
  CheckError,
  checkReuseMs,
  type Check,
} from "@chalmers-choir/maintenance/checks";
import { sql } from "drizzle-orm";

import { serverDatabase } from "@/db/server";
import { bookieOrigin } from "@/features/concerts/feed";
import { managedImages, mediaStorage } from "@/features/media/storage";
import { websiteAuth } from "@/lib/auth/application-auth";
import { createWebsiteFeatureRunner } from "@/lib/ops/feature-observations";

// Next.js may otherwise answer from its own cache.
const init: RequestInit = { cache: "no-store" };

async function storageAnswers(
  checkStorage: () => Promise<void>,
  signal: AbortSignal,
) {
  try {
    signal.throwIfAborted();
    await checkStorage();
  } catch (error) {
    if (error instanceof StorageError) throw new CheckError(error.kind);
    throw error;
  }
}

/**
 * Whether the site can use what its features need, for CSK Ops. A feature
 * without its settings is reported as turned off.
 */
export function createFeatureChecks(
  env: Record<string, string | undefined>,
  runtime: ApplicationRuntime,
): Check[] {
  const checkStorage = managedImages(
    serverDatabase(),
    mediaStorage(runtime),
  ).check;
  const auth = websiteAuth(env, runtime);
  const { origin } = runtime;
  const bookie = bookieOrigin(env.BOOKIE_URL);
  const issuer = auth.config?.expectedIssuer;
  return [
    {
      feature: "database",
      run: async () => serverDatabase().execute(sql`select 1`),
    },
    // Through the proxy, as a visitor would.
    {
      feature: "public-address",
      run: origin ? answers(new URL("/api/health/", origin), init) : undefined,
    },
    {
      feature: "storage",
      run: (signal) => storageAnswers(checkStorage, signal),
    },
    {
      feature: "hub-sign-in",
      run: issuer
        ? answers(`${issuer}/.well-known/openid-configuration`, init)
        : undefined,
    },
    {
      feature: "bookie",
      run: bookie
        ? answers(new URL("/api/website/concerts", bookie), init)
        : undefined,
    },
  ];
}

// Keep one on-demand runner per server process so concurrent reads share observations.
const state = globalThis as typeof globalThis & {
  cskWebsiteFeatureChecks?: ReturnType<typeof createWebsiteFeatureRunner>;
};

export function websiteFeatureChecks(runtime: ApplicationRuntime) {
  return (state.cskWebsiteFeatureChecks ??= createWebsiteFeatureRunner(
    createFeatureChecks(process.env, runtime).map((check) => ({
      ...check,
      reuseMs: checkReuseMs,
    })),
    runtime.environment === "production",
  ));
}
