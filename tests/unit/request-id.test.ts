import { expect, test } from "bun:test";
import { fetchWithRequestId } from "@chalmers-choir/logging";

import { withRequestId } from "../../src/lib/request-id";

function handle(requestId?: string) {
  const request = new Request("https://site.example", {
    headers: requestId ? { "X-Request-ID": requestId } : {},
  });
  return withRequestId(request, async () => new Response(null));
}

test("a valid incoming request ID is kept", async () => {
  expect((await handle("bookie_1")).headers.get("x-request-id")).toBe(
    "bookie_1",
  );
});

test("a missing or invalid request ID is replaced", async () => {
  for (const id of [undefined, "not valid", "a".repeat(65)]) {
    const used = (await handle(id)).headers.get("x-request-id");
    expect(used).toMatch(/^[0-9a-f-]{36}$/);
  }
});

test("calls made while handling the request carry its ID", async () => {
  using server = Bun.serve({
    port: 0,
    fetch: (request) => new Response(request.headers.get("x-request-id")),
  });
  const request = new Request("https://site.example", {
    headers: { "X-Request-ID": "bookie_1" },
  });
  let sent = "";
  await withRequestId(request, async () => {
    sent = await (await fetchWithRequestId(server.url)).text();
    return new Response(null);
  });
  expect(sent).toBe("bookie_1");
});
