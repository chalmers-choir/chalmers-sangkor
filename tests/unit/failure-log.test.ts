import { afterEach, expect, spyOn, test } from "bun:test";

import { onRequestError } from "../../src/instrumentation";
import { log } from "../../src/lib/log";
import { settlePublication } from "../../src/lib/publication/recovery";

const error = spyOn(log, "error").mockImplementation(() => {});
const runtime = process.env.NEXT_RUNTIME;
afterEach(() => {
  error.mockClear();
  if (runtime === undefined) delete process.env.NEXT_RUNTIME;
  else process.env.NEXT_RUNTIME = runtime;
});

test("an error in a page is logged with the route's pattern, not its URL", async () => {
  process.env.NEXT_RUNTIME = "nodejs";
  const failure = new Error("failed");
  await onRequestError(
    failure,
    { path: "/admin/login/?code=secret", method: "GET", headers: {} },
    {
      routerKind: "App Router",
      routePath: "/admin/login",
      routeType: "render",
      renderSource: "react-server-components",
      revalidateReason: undefined,
    },
  );

  expect(error).toHaveBeenCalledWith("request.failed", {
    route: "/admin/login",
    routeType: "render",
    revalidateReason: undefined,
    err: failure,
  });
});

test("a publication whose public pages can't be refreshed is logged", async () => {
  const failure = new Error("cache unavailable");
  const outcome = await settlePublication(
    {
      refresh: () => Promise.reject(failure),
      read: async () => ({ refreshPending: true }),
    },
    "faqs",
    async () => {},
  );

  expect(outcome.refreshStatus).toBe("pending");
  expect(error).toHaveBeenCalledWith("content.refresh_failed", {
    contentId: "faqs",
    err: failure,
  });
});
