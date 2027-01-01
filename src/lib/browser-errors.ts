import { installBrowserErrorReporting } from "@chalmers-choir/logging/browser";

// Next.js already logs rendered server errors and uses digests for navigation
// control errors. Only report unexpected client failures.
export const browserErrors = installBrowserErrorReporting({
  trailingSlash: true,
  ignore: (error) => error instanceof Error && "digest" in error,
});
