import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(process.cwd(), "scripts/local-db.ts");

async function cli(directory: string, action: string) {
  const process = Bun.spawn(["bun", script, action, directory], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const output =
    (await new Response(process.stdout).text()) +
    (await new Response(process.stderr).text());
  expect(await process.exited, output).toBe(0);
}
test("two disposable sites remain isolated and cleanup preserves the other site", async () => {
  const first = await mkdtemp(join(tmpdir(), "choir-first-"));
  const second = await mkdtemp(join(tmpdir(), "choir-second-"));
  try {
    await cli(first, "up");
    await cli(second, "up");
    const a = JSON.parse(await readFile(join(first, "state.json"), "utf8"));
    const b = JSON.parse(await readFile(join(second, "state.json"), "utf8"));
    expect(a.container).not.toBe(b.container);
    expect(a.databasePort).not.toBe(b.databasePort);
    expect(a.appPort).not.toBe(b.appPort);
    await cli(first, "down");
    await cli(second, "status");
    await cli(first, "down");
  } finally {
    await cli(first, "down");
    await cli(second, "down");
    await rm(first, { recursive: true, force: true });
    await rm(second, { recursive: true, force: true });
  }
}, 120_000);
