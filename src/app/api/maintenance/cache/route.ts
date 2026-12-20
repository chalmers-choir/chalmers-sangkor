import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";

import { refreshConcerts } from "@/features/concerts/server";
import { invalidatePublication } from "@/lib/publication/invalidate";

// Only the running container and its operator console share this credential.
export async function POST(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return new Response(null, { status: 403 });
  const token = await readFile(".next/maintenance-token").catch(() => null);
  const supplied = Buffer.from(auth.slice(7));
  if (
    !token ||
    token.length !== 36 ||
    supplied.length !== token.length ||
    !timingSafeEqual(token, supplied)
  ) {
    return new Response(null, { status: 403 });
  }
  refreshConcerts(true);
  await invalidatePublication(["/"], "layout");
  return new Response(null, { status: 204 });
}
