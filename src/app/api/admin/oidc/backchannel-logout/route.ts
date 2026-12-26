import { createHubDiscovery, remoteLogoutVerifier } from "@chalmers-choir/auth";
import { errors } from "jose";
import { serverDatabase } from "@/db/server";
import { hubOidcSettings } from "@/lib/auth/hub-oidc-settings";
import { revokeHubSessions } from "@/lib/auth/replay";
import { log } from "@/lib/log";

const maxBody = 16 * 1024;
const rejected = new Set([
  "ERR_JWT_EXPIRED",
  "ERR_JWT_CLAIM_VALIDATION_FAILED",
  "ERR_JWT_INVALID",
  "ERR_JWS_INVALID",
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
  "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JWKS_NO_MATCHING_KEY",
]);

async function logoutToken(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/x-www-form-urlencoded"
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  const params = new URLSearchParams(body);
  const values = params.getAll("logout_token");
  return values.length === 1 && values[0] ? values[0] : null;
}

/** Register this URL at Hub only once delivery and role revocation have been tested. */
export async function POST(request: Request) {
  const token = await logoutToken(request).catch(() => null);
  if (!token) return new Response(null, { status: 400 });

  const settings = hubOidcSettings();
  if (!settings) return new Response(null, { status: 503 });

  let verify: ReturnType<typeof remoteLogoutVerifier>;
  try {
    const metadata = (await createHubDiscovery(settings)()).serverMetadata();
    if (!metadata.jwks_uri || !metadata.id_token_signing_alg_values_supported)
      throw new Error("Missing provider signing metadata.");
    verify = remoteLogoutVerifier(
      settings,
      metadata.jwks_uri,
      metadata.id_token_signing_alg_values_supported,
    );
  } catch {
    log.warn("auth.logout_failed", { reason: "discovery_unavailable" });
    return new Response(null, { status: 503 });
  }
  let event: Awaited<ReturnType<typeof verify>>;
  try {
    event = await verify(token);
  } catch (error) {
    const retry =
      !(error instanceof Error) ||
      (error instanceof errors.JOSEError && !rejected.has(error.code)) ||
      error instanceof TypeError;
    log.warn("auth.logout_failed", {
      reason: retry ? "verification_unavailable" : "invalid_token",
    });
    return new Response(null, { status: retry ? 503 : 400 });
  }
  try {
    const sessions = await revokeHubSessions(serverDatabase(), event);
    log.audit("auth.signed_out", { method: "hub_backchannel", sessions });
    return new Response(null, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    log.warn("auth.logout_failed", { reason: "revocation_unavailable" });
    return new Response(null, { status: 503 });
  }
}
