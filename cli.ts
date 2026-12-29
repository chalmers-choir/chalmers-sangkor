import {
  maintenance,
  type ReadCommand,
  type WriteCommand,
} from "@chalmers-choir/maintenance";

import { featureReport } from "./scripts/features";
import {
  cleanupAuth,
  cleanupStorage,
  clearCache,
  localRequest,
  target,
} from "./scripts/maintenance";

type Command =
  | Omit<ReadCommand, "argument" | "run">
  | Omit<WriteCommand, "argument" | "run">;

const commands: Command[] = [
  {
    group: "Diagnostics",
    id: "features",
    label: "Show active features",
    effect: "read",
  },
  {
    group: "Diagnostics",
    id: "health",
    label: "Check application health",
    effect: "read",
  },
  {
    group: "Diagnostics",
    id: "db check",
    label: "Check database and tables",
    effect: "read",
  },
  {
    group: "Database",
    id: "db migration-help",
    label: "Show migration instructions",
    effect: "read",
  },
  {
    group: "Database",
    id: "db seed",
    label: "Import initial content",
    effect: "write",
    change:
      "Publish missing content, import images and repair legacy choir descriptions",
  },
  {
    group: "Database",
    id: "db status",
    label: "Check migration markers (0008–0010)",
    effect: "read",
  },
  {
    group: "Maintenance",
    id: "cache clear",
    label: "Clear application cache",
    effect: "write",
    change: "Regenerate public pages and concert data on the next request",
  },
  {
    group: "Maintenance",
    id: "storage cleanup",
    label: "Clean up expired image files",
    effect: "write",
    change:
      "Reclaim abandoned uploads and retired files past their retention window",
  },
  {
    group: "Maintenance",
    id: "auth cleanup",
    label: "Clean up expired auth records",
    effect: "write",
    change: "Remove expired sessions, consumed login and logout replay markers",
  },
  {
    group: "Owner",
    id: "owner create",
    label: "Create owner",
    effect: "write",
    change: "Grant website owner access",
  },
  {
    group: "Owner",
    id: "owner sign-in-code",
    label: "Issue sign-in code",
    effect: "write",
    change: "Display a single-use sign-in code in this console",
  },
  {
    group: "Owner",
    id: "owner revoke-sessions",
    label: "Revoke sessions and codes",
    effect: "write",
    change: "Sign the owner out on all devices and revoke unused codes",
  },
  {
    group: "Owner",
    id: "owner revoke-all-sessions",
    label: "Revoke everyone's sessions",
    effect: "write",
    change: "Sign out every administrator, including those from CSK Hub",
  },
];

// Only the owner script sanitizes its own errors. Never forward raw database errors.
async function run(cmd: Command, email?: string) {
  try {
    if (cmd.id === "db migration-help") {
      console.log(
        "Run bun run db:migrate in the one-shot migrate service with its administrative DATABASE_URL. Keep those credentials out of the app container.",
      );
      return 0;
    }
    if (cmd.id === "db status") {
      const { checkMigrationMarkers } =
        await import("./scripts/migration-status");
      return checkMigrationMarkers();
    }
    if (cmd.id === "features") {
      console.log("Feature configuration (connectivity not tested)");
      console.log(featureReport(process.env));
      return 0;
    }
    if (cmd.id === "health") {
      const response = await localRequest("/api/health/");
      if (response.status !== 200) throw new Error();
      console.log("Application and database are responding.");
      return 0;
    }
    if (cmd.id === "cache clear") {
      await clearCache();
      console.log("Application cache cleared. Pages regenerate on demand.");
      return 0;
    }
    if (cmd.id === "storage cleanup") {
      const result = await cleanupStorage();
      console.log(
        `Storage cleanup: ${result.deleted} deleted, ${result.failed} failed.`,
      );
      return result.failed ? 1 : 0;
    }
    if (cmd.id === "auth cleanup") {
      const result = await cleanupAuth();
      console.log(
        `Auth cleanup: ${result.sessions} sessions, ${result.logins} login markers, ${result.logouts} logout markers removed.`,
      );
      return 0;
    }
    const owner = cmd.group === "Owner";
    const args = owner
      ? ["scripts/owner.ts", cmd.id.split(" ")[1], ...(email ? [email] : [])]
      : [cmd.id === "db seed" ? "scripts/seed.ts" : "scripts/check-db.ts"];
    const child = Bun.spawn([process.execPath, ...args], {
      stdout: "inherit",
      stderr: owner ? "inherit" : "ignore",
    });
    const status = await child.exited;
    if (!owner && status !== 0)
      console.error("Check database access, migrations and image storage.");
    if (cmd.id === "db seed" && status === 0)
      console.log("Next, run Clear application cache in the running app.");
    return status;
  } catch {
    console.error(
      `${cmd.label} failed. Check the running app, deploy/start.sh and PORT.`,
    );
    return 1;
  }
}

const ownerEmail = {
  name: "EMAIL",
  message: "Owner email",
  validate: (value: string | undefined) =>
    value?.includes("@") ? undefined : "Enter an email address",
};

process.exitCode = await maintenance(
  "Chalmers Sångkör",
  target(),
  commands.map((cmd) => ({
    ...cmd,
    argument:
      cmd.group === "Owner" && cmd.id !== "owner revoke-all-sessions"
        ? ownerEmail
        : undefined,
    run: (email?: string) => run(cmd, email),
  })),
);
