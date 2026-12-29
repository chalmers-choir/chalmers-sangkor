import {
  CheckError,
  createCheckRunner,
  type Check,
  type ObservedCheckResult,
} from "@chalmers-choir/maintenance/checks";

export type FeatureObservation =
  | ObservedCheckResult
  | (Omit<
      Extract<ObservedCheckResult, { state: "failed" }>,
      "feature" | "reason"
    > & {
      feature: "public-address";
      reason: "http_4xx";
    });

/** Keep the known production domain-cutover failure distinguishable without exposing raw reasons. */
export function createWebsiteFeatureRunner(
  checks: Check[],
  production: boolean,
) {
  let publicAddress4xx = false;
  const observe = createCheckRunner(
    checks.map((check) => {
      const run = check.run;
      if (!production || check.feature !== "public-address" || !run)
        return check;
      return {
        ...check,
        run: async (signal: AbortSignal) => {
          publicAddress4xx = false;
          try {
            await run(signal);
          } catch (error) {
            publicAddress4xx =
              !signal.aborted &&
              error instanceof CheckError &&
              /^http_4[0-9]{2}$/.test(error.reason);
            throw error;
          }
        },
      };
    }),
  );
  // Share the whole observation while it is pending, so the public-address reason cannot
  // be replaced by a later check while waiting on other features.
  let pending: Promise<FeatureObservation[]> | undefined;
  return () =>
    (pending ??= observe()
      .then((results): FeatureObservation[] =>
        results.map((result) =>
          result.feature === "public-address" &&
          result.state === "failed" &&
          result.reason === "error" &&
          publicAddress4xx
            ? { ...result, feature: "public-address", reason: "http_4xx" }
            : result,
        ),
      )
      .finally(() => {
        pending = undefined;
      }));
}
