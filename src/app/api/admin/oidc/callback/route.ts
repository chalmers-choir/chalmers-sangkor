import { connection, type NextRequest } from "next/server";

import { finishHubSignIn } from "@/lib/auth/hub-oidc";

export async function GET(request: NextRequest) {
  await connection();
  return finishHubSignIn(request);
}
