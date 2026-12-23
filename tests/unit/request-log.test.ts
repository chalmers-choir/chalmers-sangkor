import { afterEach, beforeEach, expect, test } from "bun:test";
import { createLogger } from "@chalmers-choir/logging";
import { context, trace, type Attributes } from "@opentelemetry/api";

import { withRequestId } from "../../src/lib/request-id";
import { logRequests } from "../../src/lib/request-log";

const entries: Record<string, unknown>[] = [];

beforeEach(() => {
  entries.length = 0;
  logRequests(
    createLogger({
      service: "test",
      env: {},
      write: (line) => entries.push(JSON.parse(line)),
    }),
  );
});

afterEach(() => {
  trace.disable();
  context.disable();
});

/** Records the span Next.js makes for a request. */
function request(attributes: Attributes, handle = async () => {}) {
  return trace.getTracer("next.js").startActiveSpan(
    "GET",
    {
      attributes: {
        "next.span_type": "BaseServer.handleRequest",
        "http.method": "GET",
        "http.target": "/om-oss/x/?token=secret",
        "http.status_code": 200,
        ...attributes,
      },
    },
    async (span) => {
      await handle();
      span.end();
    },
  );
}

test("a request is logged with its route pattern, never its URL", async () => {
  await request({ "next.route": "/om-oss/[slug]" });
  await request({ "http.status_code": 404 });

  expect(entries).toMatchObject([
    {
      msg: "request.completed",
      method: "GET",
      route: "/om-oss/[slug]",
      status: 200,
      durationMs: expect.any(Number),
    },
    { msg: "request.completed", route: "/*", status: 404 },
  ]);
  expect(JSON.stringify(entries)).not.toContain("secret");
});

test("health checks and resized images are logged only when they fail", async () => {
  const image = { "http.target": "/_next/image/?url=%2Fmedia%2F1%2F&w=640" };
  await request({ "next.route": "/api/health" });
  await request(image);
  await request({ "next.route": "/api/health", "http.status_code": 503 });
  await request({ ...image, "http.status_code": 404 });

  expect(entries).toMatchObject([
    { route: "/api/health", status: 503 },
    { route: "/_next/image", status: 404 },
  ]);
});

test("only the visitor's own request is logged", async () => {
  await request({ "next.bubble": true });
  await request({ "next.span_type": "AppRender.getBodyResult" });
  await request({ "next.route": "/" }, () => request({}));

  expect(entries).toMatchObject([{ route: "/" }]);
  expect(entries).toHaveLength(1);
});

test("the request ID of a route handler is logged", async () => {
  await request({ "next.route": "/api/revalidate/concerts" }, () =>
    trace.getTracer("next.js").startActiveSpan("handler", async (span) => {
      await withRequestId(
        new Request("https://site.example", {
          headers: { "X-Request-ID": "bookie_1" },
        }),
        async () => new Response(null),
      );
      span.end();
    }),
  );
  await request({ "next.route": "/" });

  expect(entries[0]).toMatchObject({ requestId: "bookie_1" });
  expect(entries[1]).not.toHaveProperty("requestId");
});
