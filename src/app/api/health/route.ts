import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { serverDatabase } from "@/db/server";

const noStore = { "Cache-Control": "no-store" };

/**
 * The health check every CSK app serves: 200 once the database answers, 503 before. version is the
 * release the image was built from, so csk-infra's post-deploy check can wait for a new one.
 */
export async function GET() {
  await connection();
  const version = process.env.APP_VERSION ?? "dev";

  try {
    await serverDatabase().execute(sql`select 1`);
  } catch {
    return Response.json(
      { status: "unavailable", version },
      { status: 503, headers: noStore },
    );
  }

  return Response.json({ status: "ok", version }, { headers: noStore });
}
