import "server-only";

import { serverDatabase } from "@/db/server";
import { managedImages, mediaStorage } from "@/features/media/storage";
import { websiteAuth } from "@/lib/auth/application-auth";
import { websiteFeatureChecks } from "@/lib/feature-checks";
import { websiteRuntime } from "@/lib/runtime";

import { createOpsReceiver, diagnosticsDisabled } from "./receiver";

let receiver: ReturnType<typeof createOpsReceiver>;

/** Runtime settings and storage are resolved only within a real server request. */
export function opsDiagnostics(request: Request, path: string[]) {
  if (!receiver) {
    const runtime = websiteRuntime();
    if (runtime.mode !== "deployed") return diagnosticsDisabled();
    const issuer = websiteAuth(process.env, runtime).config?.expectedIssuer;
    if (!issuer) return diagnosticsDisabled();

    receiver = createOpsReceiver(
      runtime,
      issuer,
      websiteFeatureChecks(runtime),
      managedImages(serverDatabase(), mediaStorage(runtime)),
    );
  }
  return receiver ? receiver(request, path) : diagnosticsDisabled();
}
