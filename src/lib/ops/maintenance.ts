import {
  createRemoteCommands,
  type RemoteCommandAudit,
  type RemoteCommandRuntime,
} from "@chalmers-choir/maintenance/commands";

import type { managedImages } from "@/features/media/storage";
import { log } from "@/lib/log";

export const storageCleanupScope =
  "api:chalmers-sangkor.maintenance.storage-cleanup.run";
export const storageCleanupId = "storage-cleanup";

type ManagedCleanup = Pick<ReturnType<typeof managedImages>, "cleanup">;

function auditCommand({ requestId, ...event }: RemoteCommandAudit) {
  log.audit("maintenance.remote", { commandRequestId: requestId, ...event });
}

export function websiteMaintenance(
  runtime: RemoteCommandRuntime,
  files: ManagedCleanup,
  audit = auditCommand,
) {
  return createRemoteCommands(
    runtime,
    [
      {
        id: storageCleanupId,
        group: "Storage",
        label: "Clean up eligible managed files",
        effect: "write",
        change:
          "Permanently delete eligible retired or abandoned managed files after their retention and retry windows. Does not remove live files, media reservations or unmanaged objects.",
        destructive: true,
        environments: ["development", "staging", "production"],
        parameters: [],
        metricKeys: ["deleted", "failed"],
        async run() {
          const { deleted, failed } = await files.cleanup();
          if (
            ![deleted, failed].every(
              (count) => Number.isSafeInteger(count) && count >= 0,
            )
          )
            throw Error("Invalid cleanup counts");
          return {
            outcome:
              failed === 0 ? "succeeded" : deleted > 0 ? "partial" : "failed",
            values: { deleted, failed },
          };
        },
      },
    ],
    { audit },
  );
}
