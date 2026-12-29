import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { serverDatabase } from "@/db/server";
import { log } from "@/lib/log";
import { websiteRuntime } from "@/lib/runtime";

const noStore = { "Cache-Control": "no-store" };

/** Fails when the database hangs, so that the health check answers in time. */
async function withTimeout(work: PromiseLike<unknown>, ms = 3000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`No answer within ${ms} ms`)),
      ms,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The health check every CSK app serves: 200 once the database answers, 503 before. version is the
 * release the image was built from, so csk-infra's post-deploy check can wait for a new one.
 */
export async function GET() {
  await connection();
  const { version, reportedEnvironment: environment } = websiteRuntime();

  try {
    await withTimeout(serverDatabase().execute(sql`select 1`));
  } catch (error) {
    log.error("health.failed", { err: error });
    return Response.json(
      { status: "unavailable", version, environment },
      { status: 503, headers: noStore },
    );
  }

  return Response.json(
    { status: "ok", version, environment },
    { headers: noStore },
  );
}
