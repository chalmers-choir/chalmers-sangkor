import type { Logger } from "@chalmers-choir/logging";
import { trace } from "@opentelemetry/api";
import {
  NodeTracerProvider,
  type ReadableSpan,
  type SpanProcessor,
} from "@opentelemetry/sdk-trace-node";

const requestIdAttribute = "csk.request_id";
/** Resized images, which have no route of their own. */
const imageRoute = "/_next/image";
/** A page shows many images, and the health check never stops. */
const loggedOnFailure = new Set<unknown>(["/api/health", imageRoute]);

/** Puts the ID on the `request.completed` entry of the request being handled. */
export function setLoggedRequestId(requestId: string) {
  trace.getActiveSpan()?.setAttribute(requestIdAttribute, requestId);
}

/**
 * Turns Next.js's request spans into `request.completed` entries. Next.js has
 * no hook that sees both the matched route and the final status, but its
 * tracing does. Static files have no span.
 */
export class RequestLogProcessor implements SpanProcessor {
  /** By trace: the ID is set on a span inside the request's own. */
  private readonly requestIds = new Map<string, string>();

  constructor(private readonly logger: Logger) {}

  onStart() {}

  onEnd(span: ReadableSpan) {
    const { attributes, duration } = span;
    const { traceId } = span.spanContext();
    const id = attributes[requestIdAttribute];
    if (typeof id === "string") this.requestIds.set(traceId, id);

    // A request that passes src/proxy.ts has an extra span for that step, marked `next.bubble`.
    // A request with a parent is Next.js itself, fetching the original of an image it resizes.
    if (
      attributes["next.span_type"] !== "BaseServer.handleRequest" ||
      attributes["next.bubble"] ||
      span.parentSpanContext
    )
      return;
    const requestId = this.requestIds.get(traceId);
    this.requestIds.delete(traceId);

    const status = Number(attributes["http.status_code"]);
    // Only the pattern, never the URL, which can carry tokens.
    const route =
      attributes["next.route"] ??
      (String(attributes["http.target"]).startsWith(imageRoute)
        ? imageRoute
        : "/*");
    if (loggedOnFailure.has(route) && status < 400) return;

    const [seconds, nanoseconds] = duration;
    this.logger.info("request.completed", {
      ...(requestId && { requestId }),
      method: attributes["http.method"],
      route,
      status,
      durationMs: Math.round(seconds * 1000 + nanoseconds / 1e6),
    });
  }

  async forceFlush() {}

  async shutdown() {}
}

/** Logs every request Next.js answers. Nothing is sent to a tracing service. */
export function logRequests(logger: Logger) {
  new NodeTracerProvider({
    spanProcessors: [new RequestLogProcessor(logger)],
  }).register({
    // Neither trust trace headers from visitors nor send them to other services.
    propagator: null,
  });
}
