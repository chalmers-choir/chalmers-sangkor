import { connection } from "next/server";

import { methodNotAllowed } from "@/lib/ops/receiver";
import { opsDiagnostics } from "@/lib/ops/server";
import { withRequestId } from "@/lib/request-id";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  await connection();
  const { path } = await params;
  return withRequestId(request, async () => opsDiagnostics(request, path));
}

// Next automatically falls back from HEAD to GET; do not perform even a read-only scan for HEAD.
export const HEAD = methodNotAllowed;
export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
