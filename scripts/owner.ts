import { randomUUID } from "node:crypto";
import { emitKeypressEvents } from "node:readline";
import { hashPassword } from "better-auth/crypto";
import { eq, sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { account, session, user, websiteAdministrator } from "../src/db/schema";

async function secretPrompt(label: string): Promise<string> {
  if (!process.stdin.isTTY)
    throw new Error("Use a terminal, or explicitly supply --password-stdin.");
  process.stdout.write(label);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let secret = "";
    const cleanup = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.off("keypress", onKey);
      process.stdout.write("\n");
    };
    const onKey = (text: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === "c") {
        cleanup();
        reject(new Error("Cancelled."));
      } else if (key.name === "return") {
        cleanup();
        resolve(secret);
      } else if (key.name === "backspace") secret = secret.slice(0, -1);
      else if (text && !key.ctrl) secret += text;
    };
    process.stdin.on("keypress", onKey);
  });
}

const [action, rawEmail, inputMode, ...extra] = process.argv.slice(2);
try {
  if (
    !["create", "reset-password"].includes(action) ||
    !rawEmail ||
    extra.length ||
    (inputMode && inputMode !== "--password-stdin")
  )
    throw new Error(
      "Usage: bun run owner create|reset-password email [--password-stdin]",
    );
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("A valid owner email is required.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const password =
    inputMode === "--password-stdin"
      ? (await Bun.stdin.text()).replace(/\r?\n$/, "")
      : await secretPrompt("Password (12–128 characters, hidden): ");
  if (password.length < 12 || password.length > 128 || /[\r\n]/.test(password))
    throw new Error("Password must contain 12–128 characters on one line.");
  if (!inputMode && (await secretPrompt("Confirm password: ")) !== password)
    throw new Error("Passwords do not match.");
  const hashed = await hashPassword(password);
  const { db, close } = createDatabase(process.env.DATABASE_URL);
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(739861201)`);
      const [owner] = await tx
        .select({ id: user.id, email: user.email })
        .from(websiteAdministrator)
        .innerJoin(user, eq(user.id, websiteAdministrator.userId));
      if (action === "create") {
        if (owner)
          throw new Error(
            "Owner already exists; use reset-password for recovery.",
          );
        const id = randomUUID();
        await tx
          .insert(user)
          .values({ id, name: "Webbplatsägare", email, emailVerified: false });
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          userId: id,
          password: hashed,
        });
        await tx.insert(websiteAdministrator).values({ userId: id });
      } else {
        if (!owner || owner.email !== email)
          throw new Error("No matching owner; no credentials changed.");
        const changed = await tx
          .update(account)
          .set({ password: hashed, updatedAt: new Date() })
          .where(
            sql`${account.userId} = ${owner.id} and ${account.providerId} = 'credential'`,
          )
          .returning({ id: account.id });
        if (changed.length !== 1)
          throw new Error(
            "Owner credential account missing; no credentials changed.",
          );
        await tx.delete(session).where(eq(session.userId, owner.id));
      }
    });
    console.log(
      action === "create"
        ? "Owner created."
        : "Owner password reset; existing sessions revoked.",
    );
  } finally {
    await close();
  }
} catch (error) {
  // Never print database/adapter errors, which may include bound credentials.
  const message =
    error instanceof Error && !("query" in error) && !("cause" in error)
      ? error.message
      : "Owner command failed; no changes committed. Check identity and migrated database.";
  console.error(message);
  process.exitCode = 1;
}
