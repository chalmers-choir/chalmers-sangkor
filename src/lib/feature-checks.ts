import { S3ServiceException } from "@aws-sdk/client-s3";
import {
  answers,
  CheckError,
  type Check,
} from "@chalmers-choir/maintenance/checks";
import { sql } from "drizzle-orm";

import { serverDatabase } from "@/db/server";
import { bookieOrigin } from "@/features/concerts/feed";
import { checkStorage } from "@/features/media/storage";
import { readAppOrigin } from "@/lib/app-origin";

// Next.js may otherwise answer from its own cache.
const init: RequestInit = { cache: "no-store" };

async function storageAnswers(signal: AbortSignal) {
  try {
    await checkStorage(signal);
  } catch (error) {
    // The name is S3's error code, such as NoSuchBucket.
    if (error instanceof S3ServiceException) throw new CheckError(error.name);
    throw error;
  }
}

/**
 * Whether the site can use what its features need, for the health page in Grafana. A feature
 * without its settings is reported as turned off.
 */
export function createFeatureChecks(
  env: Record<string, string | undefined>,
): Check[] {
  const origin = readAppOrigin(env);
  const bookie = bookieOrigin(env.BOOKIE_URL);
  const hub = env.OIDC_CLIENT_ID && env.OIDC_CLIENT_SECRET && env.OIDC_ISSUER;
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
    { feature: "storage", run: storageAnswers },
    {
      feature: "hub-sign-in",
      run: hub
        ? answers(`${hub}/.well-known/openid-configuration`, init)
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
