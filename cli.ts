import * as clack from "@clack/prompts";

import { featureReport } from "./scripts/features";
import { clearCache, localRequest, target } from "./scripts/maintenance";
import { simplePrompts } from "./scripts/simple-prompts";

const commands = [
  { group: "Diagnostics", id: "features", label: "Show active features" },
  { group: "Diagnostics", id: "health", label: "Check application health" },
  { group: "Diagnostics", id: "db check", label: "Check database and tables" },
  {
    group: "Database",
    id: "db migration-help",
    label: "Show migration instructions",
  },
  {
    group: "Database",
    id: "db seed",
    label: "Import initial content",
    effect:
      "Publish missing content, import images and repair legacy choir descriptions",
  },
  {
    group: "Database",
    id: "db status",
    label: "Check migration markers (0008–0009)",
  },
  {
    group: "Maintenance",
    id: "cache clear",
    label: "Clear application cache",
    effect: "Regenerate public pages and concert data on the next request",
  },
  {
    group: "Owner",
    id: "owner create",
    label: "Create owner",
    effect: "Grant website owner access",
  },
  {
    group: "Owner",
    id: "owner sign-in-code",
    label: "Issue sign-in code",
    effect: "Display a single-use sign-in code in this console",
  },
  {
    group: "Owner",
    id: "owner revoke-sessions",
    label: "Revoke sessions and codes",
    effect: "Sign the owner out on all devices and revoke unused codes",
  },
];
type Command = (typeof commands)[number];

const banner = `Chalmers Sångkör · ${process.env.APP_VERSION ?? "dev"} · ${target()}`;
function help() {
  console.log(banner);
  console.log("bun cli.ts  (interactive terminal)");
  console.log("bun cli.ts --simple  (numbered plain-text menu)\n");
  for (const cmd of commands) {
    const usage =
      cmd.id +
      (cmd.group === "Owner" ? " EMAIL" : "") +
      (cmd.effect ? " --yes" : "");
    console.log(`  bun cli.ts ${usage.padEnd(36)} ${cmd.label}`);
  }
}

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
    const owner = cmd.group === "Owner";
    const args = owner
      ? ["scripts/owner.ts", cmd.id.split(" ")[1], email!]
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

async function menu({
  intro,
  outro,
  select,
  text,
  confirm,
}: typeof clack | ReturnType<typeof simplePrompts>) {
  intro(banner);
  const groups = [...new Set(commands.map((cmd) => cmd.group))];
  while (true) {
    const group = await select({
      message: "Maintenance menu",
      options: [...groups, "Exit"].map((value) => ({ value, label: value })),
    });
    if (clack.isCancel(group) || group === "Exit") break;
    const id = await select({
      message: group,
      options: [
        ...commands
          .filter((cmd) => cmd.group === group)
          .map((cmd) => ({ value: cmd.id, label: cmd.label })),
        { value: "back", label: "Back" },
      ],
    });
    if (clack.isCancel(id) || id === "back") continue;
    const cmd = commands.find((cmd) => cmd.id === id)!;
    const email =
      group === "Owner"
        ? await text({
            message: "Owner email",
            validate: (value: string | undefined) =>
              value?.includes("@") ? undefined : "Enter an email address",
          })
        : undefined;
    if (clack.isCancel(email) || (group === "Owner" && !email)) continue;
    if (
      cmd.effect &&
      (await confirm({
        message: `${target()} · ${cmd.effect}${email ? " for " + email : ""}?`,
        initialValue: false,
      })) !== true
    )
      continue;
    await run(cmd, email);
  }
  outro("Console closed.");
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--simple") {
  const prompts = simplePrompts();
  try {
    await menu(prompts);
  } catch (error) {
    if (error !== prompts.end) throw error;
    console.log("Console closed.");
  } finally {
    prompts.close();
  }
} else if (!args.length && process.stdin.isTTY && process.stdout.isTTY) {
  await menu(clack);
} else if (!args.length || args[0] === "--help") {
  help();
} else {
  const confirmed = args.at(-1) === "--yes";
  if (confirmed) args.pop();
  const email =
    args[0] === "owner" && args.length === 3 ? args.pop() : undefined;
  const cmd = commands.find((c) => c.id === args.join(" "));
  if (
    !cmd ||
    Boolean(cmd.effect) !== confirmed ||
    (cmd.group === "Owner" && !email)
  ) {
    help();
    process.exitCode = 2;
  } else {
    console.log(banner);
    process.exitCode = await run(cmd, email);
  }
}
