import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { expect, test } from "bun:test";

async function owner(...args: string[]) {
  const child = Bun.spawn(["bun", "scripts/owner.ts", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const output =
    (await new Response(child.stdout).text()) +
    (await new Response(child.stderr).text());
  return { status: await child.exited, output };
}

test("owner creation needs only an explicit identity, and a code is issued separately", async () => {
  const created = await owner("create", "Owner@Example.test");
  expect(created.status, created.output).toBe(0);
  expect(created.output).toContain("Owner created");
  const issued = await owner("sign-in-code", "owner@example.test");
  expect(issued.status, issued.output).toBe(0);
  expect(issued.output).toMatch(
    /Sign-in code: [0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}\n/,
  );
});

test("setup refuses a second owner, and codes and revocation refuse an unrelated identity", async () => {
  for (const action of ["create", "sign-in-code", "revoke-sessions"]) {
    const { status, output } = await owner(action, "another@example.test");
    expect(status).toBe(1);
    expect(output).toContain(
      action === "create" ? "Owner already exists" : "No matching owner",
    );
    expect(output).not.toContain("Sign-in code");
  }
});

test("the command rejects unknown actions and extra arguments", async () => {
  for (const args of [
    ["reset-password", "owner@example.test"],
    ["sign-in-code", "owner@example.test", "--password-stdin"],
  ]) {
    const { status, output } = await owner(...args);
    expect(status).toBe(1);
    expect(output).toContain("Usage: bun run owner");
  }
});
