import { browserErrorHandler } from "@chalmers-choir/logging/browser-report";

import { log } from "@/lib/log";
import { withRequestId } from "@/lib/request-id";
import { websiteRuntime } from "@/lib/runtime";

// Runtime settings are not available during the build. Keep one receiver per
// server process after startup so its budget spans requests.
let receive: ReturnType<typeof browserErrorHandler> | undefined;

/** Public startup errors need no account, but must pass the shared origin and payload guards. */
export function POST(request: Request) {
  return withRequestId(request, () => {
    receive ??= browserErrorHandler({
      logger: log,
      origin: websiteRuntime().origin,
    });
    return receive(request);
  });
}
