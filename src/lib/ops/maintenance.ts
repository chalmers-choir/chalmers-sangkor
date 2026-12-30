import {
  createRemoteCommands,
  type RemoteCommandAudit,
  type RemoteCommandRuntime,
} from "@chalmers-choir/maintenance/commands";

import type { managedImages } from "@/features/media/storage";
import { log } from "@/lib/log";

export const storageCleanupId = "storage-cleanup";
export const storageCleanupScope = `api:chalmers-sangkor.maintenance.${storageCleanupId}.run`;

export function isMaintenanceCommand(path: string[]) {
  return path[0] === "maintenance" && path.length === 2;
}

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
