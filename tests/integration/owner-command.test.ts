import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { expect, test } from "bun:test";

import { createDatabase } from "../../src/db/client";
import { adminActor, authSessions } from "../../src/db/schema";
import { startSession } from "../../src/lib/auth/sessions";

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

test("every administrator can be signed out at once, including those from Hub", async () => {
  const { db, close } = createDatabase(process.env.DATABASE_URL!);
  try {
    const [actor] = await db
      .insert(adminActor)
      .values({
        providerIssuer: "https://hub.example.test/api/auth",
        providerSubject: crypto.randomUUID(),
        displayName: "Hub admin",
      })
      .returning({
        id: adminActor.id,
        issuer: adminActor.providerIssuer,
        subject: adminActor.providerSubject,
      });
    await startSession(db, actor.id, {
      issuer: actor.issuer,
      subject: actor.subject,
    });

    const { status, output } = await owner("revoke-all-sessions");
    expect(status, output).toBe(0);
    expect(await db.select().from(authSessions)).toEqual([]);
  } finally {
    await close();
  }
});

test("the command rejects unknown actions and extra arguments", async () => {
  for (const args of [
    ["reset-password", "owner@example.test"],
    ["sign-in-code", "owner@example.test", "--password-stdin"],
    ["revoke-all-sessions", "owner@example.test"],
    ["revoke-sessions"],
  ]) {
    const { status, output } = await owner(...args);
    expect(status).toBe(1);
    expect(output).toContain("Usage: bun run owner");
  }
});
