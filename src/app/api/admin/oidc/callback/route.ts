import { connection, type NextRequest } from "next/server";

import { finishHubSignIn } from "@/lib/auth/hub-oidc";
import { withRequestId } from "@/lib/request-id";

export async function GET(request: NextRequest) {
  await connection();
  return withRequestId(request, () => finishHubSignIn(request));
}
