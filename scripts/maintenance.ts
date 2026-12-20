import { readFile } from "node:fs/promises";

export function target(site = process.env.SITE_URL) {
  const host = site && URL.canParse(site) ? new URL(site).hostname : "";
  switch (host) {
    case "staging.chalmerssangkor.se":
      return "STAGING";
    case "chalmerssangkor.se":
    case "www.chalmerssangkor.se":
      return "PRODUCTION";
    case "127.0.0.1":
    case "localhost":
      return "LOCAL";
    default:
      return "UNKNOWN — verify the target before making changes";
  }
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
