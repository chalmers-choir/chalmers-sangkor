import { connection } from "next/server";

import { isMaintenanceCommand } from "@/lib/ops/maintenance";
import { methodNotAllowed } from "@/lib/ops/receiver";
import { opsDiagnostics } from "@/lib/ops/server";
import { withRequestId } from "@/lib/request-id";

async function receive(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  await connection();
  const { path } = await params;
  if (request.method === "POST" && !isMaintenanceCommand(path))
    return methodNotAllowed();
  return withRequestId(request, async () => opsDiagnostics(request, path));
}

export const GET = receive;
export const POST = receive;

// Next automatically falls back from HEAD to GET; do not perform even a read-only scan for HEAD.
export const HEAD = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
