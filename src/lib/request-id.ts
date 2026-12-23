import { randomUUID } from "node:crypto";

import { withLogContext } from "@chalmers-choir/logging";

import { setLoggedRequestId } from "./request-log";

/**
 * Handles `request` with a request ID on every log entry and on the response.
 * Keeps the caller's ID when it is valid, so one action can be followed
 * through both applications.
 */
export async function withRequestId(
  request: Request,
  handle: () => Promise<Response>,
) {
  const incoming = request.headers.get("x-request-id") ?? "";
  const requestId = /^[A-Za-z0-9_-]{1,64}$/.test(incoming)
    ? incoming
    : randomUUID();
  setLoggedRequestId(requestId);

  const response = await withLogContext({ requestId }, handle);
  response.headers.set("X-Request-ID", requestId);
  return response;
}
