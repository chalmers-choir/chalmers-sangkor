import { targetLabel } from "@chalmers-choir/maintenance";
import { readFile } from "node:fs/promises";

export function target(site = process.env.APP_ORIGIN) {
  return targetLabel(
    site,
    ["chalmerssangkor.se", "www.chalmerssangkor.se"],
    "staging.chalmerssangkor.se",
  );
}

export async function localRequest(path: string, options?: RequestInit) {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid port");
  return fetch(`http://127.0.0.1:${port}${path}`, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
}

export async function clearCache() {
  const token = await readFile(".next/maintenance-token", "utf8");
  const response = await localRequest("/api/maintenance/cache/", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status !== 204) throw new Error("Cache invalidation failed");
}

/** The same reservation and shared-file cleanup as application startup. */
export async function cleanupStorage() {
  if (!process.env.DATABASE_URL) throw new Error("Configure DATABASE_URL");
  const { createDatabase } = await import("../src/db/client");
  const { mediaStore } = await import("../src/features/media/store");
  const { mediaStorage } = await import("../src/features/media/storage");
  const { db, close } = createDatabase(process.env.DATABASE_URL);
  try {
    return await mediaStore(db, mediaStorage()).cleanup();
  } finally {
    await close();
  }
}

export async function cleanupAuth() {
  if (!process.env.DATABASE_URL) throw new Error("Configure DATABASE_URL");
  const { createDatabase } = await import("../src/db/client");
  const { sessionStore } = await import("../src/lib/auth/sessions");
  const { db, close } = createDatabase(process.env.DATABASE_URL);
  try {
    return await sessionStore(db).cleanup();
  } finally {
    await close();
  }
}
