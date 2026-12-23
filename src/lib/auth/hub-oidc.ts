import "server-only";
import type { NextRequest } from "next/server";
import { fetchWithRequestId } from "@chalmers-choir/logging";
import * as oidc from "openid-client";

import { adminActor } from "@/db/schema";
import { serverDatabase } from "@/db/server";
import { log } from "@/lib/log";

import { adminReturnPath } from "./admin-return-path";
import { isSessionToken, startSession } from "./credentials";
import { hubGrantsWebsiteAdmin } from "./hub-website-access";
import { hubOidcSettings } from "./hub-oidc-settings";
import { sessionCookie, siteUrl } from "./server";

const callbackPath = "/api/admin/oidc/callback/";

function loginProblem(hub: "failed" | "denied", returnTo = "/admin/") {
  const search = new URLSearchParams({ hub });
  if (returnTo !== "/admin/") search.set("returnTo", returnTo);
  return `/admin/login/?${search}`;
}

function transactionCookieName() {
  return siteUrl().protocol === "https:"
    ? "__Host-sangkor_oidc"
    : "sangkor_oidc";
}

function redirect(location: string, transaction?: string) {
  const response = new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  if (transaction !== undefined) {
    const secure = siteUrl().protocol === "https:" ? "; Secure" : "";
    const maxAge = transaction ? 600 : 0;
    response.headers.append(
      "Set-Cookie",
      `${transactionCookieName()}=${transaction}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Lax${secure}`,
    );
  }
  return response;
}

async function discoverHub(
  settings: NonNullable<ReturnType<typeof hubOidcSettings>>,
) {
  const config = await oidc.discovery(
    settings.url,
    settings.clientId,
    { token_endpoint_auth_method: "client_secret_basic" },
    oidc.ClientSecretBasic(settings.clientSecret),
    {
      timeout: 10,
      execute: [oidc.enableNonRepudiationChecks],
      [oidc.customFetch]: fetchWithRequestId as oidc.CustomFetch,
    },
  );
  if (config.serverMetadata().issuer !== settings.issuer) {
    throw new Error("CSK Hub discovery issuer mismatch");
  }
  return config;
}

export async function beginHubSignIn(destination: unknown) {
  const returnTo = adminReturnPath(destination);
  const settings = hubOidcSettings();
  if (!settings) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "not_configured",
    });
    return redirect(loginProblem("failed", returnTo));
  }

  try {
    const config = await discoverHub(settings);
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const authorization = oidc.buildAuthorizationUrl(config, {
      redirect_uri: new URL(callbackPath, siteUrl()).href,
      scope: "openid profile",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
      nonce,
    });

    const destination = Buffer.from(returnTo).toString("base64url");
    return redirect(
      authorization.href,
      [verifier, state, nonce, destination].join("."),
    );
  } catch (error) {
    log.error("auth.sign_in_failed", {
      method: "hub",
      reason: "start_failed",
      err: error,
    });
    return redirect(loginProblem("failed", returnTo));
  }
}

export async function finishHubSignIn(request: NextRequest) {
  const settings = hubOidcSettings();
  if (!settings) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "not_configured",
    });
    return redirect(loginProblem("failed"));
  }

  const transaction = request.cookies.get(transactionCookieName())?.value;
  const [verifier, state, nonce, destination, extra] =
    transaction?.split(".") ?? [];
  if (extra !== undefined || ![verifier, state, nonce].every(isSessionToken)) {
    log.warn("auth.sign_in_failed", { method: "hub", reason: "expired" });
    return redirect(loginProblem("failed"), "");
  }

  const returnTo = adminReturnPath(
    Buffer.from(destination ?? "", "base64url").toString(),
  );
  const callback = new URL(callbackPath, siteUrl());
  callback.search = request.nextUrl.search;
  if (callback.searchParams.get("state") !== state) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "state_mismatch",
    });
    return redirect(loginProblem("failed", returnTo), "");
  }
  const hubError = callback.searchParams.get("error");
  if (hubError !== null) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "refused_by_hub",
      hubError: hubError.slice(0, 50),
    });
    return redirect(loginProblem("failed", returnTo), "");
  }

  try {
    const config = await discoverHub(settings);
    const tokens = await oidc.authorizationCodeGrant(config, callback, {
      pkceCodeVerifier: verifier,
      expectedState: state,
      expectedNonce: nonce,
    });
    const claims = tokens.claims();
    if (!claims?.sub) throw new Error("Missing Hub subject");

    const profile = await oidc.fetchUserInfo(
      config,
      tokens.access_token,
      claims.sub,
    );
    if (!hubGrantsWebsiteAdmin(profile)) {
      log.audit("auth.sign_in_denied", { method: "hub" });
      return redirect(loginProblem("denied", returnTo), "");
    }

    const displayName =
      typeof profile.name === "string" && profile.name.trim()
        ? profile.name.trim()
        : "CSK Hub";
    const session = await serverDatabase().transaction(async (tx) => {
      const [actor] = await tx
        .insert(adminActor)
        .values({
          providerIssuer: claims.iss,
          providerSubject: claims.sub,
          displayName,
        })
        .onConflictDoUpdate({
          target: [adminActor.providerIssuer, adminActor.providerSubject],
          set: { displayName },
        })
        .returning({ id: adminActor.id });
      const started = await startSession(tx, actor.id, { hubAuthorized: true });
      return { ...started, actorId: actor.id };
    });
    log.audit("auth.signed_in", { method: "hub", actorId: session.actorId });

    const response = redirect(returnTo, "");
    response.headers.append(
      "Set-Cookie",
      sessionCookie(session.token, session.expiresAt),
    );
    return response;
  } catch (error) {
    log.error("auth.sign_in_failed", {
      method: "hub",
      reason: "exchange_failed",
      err: error,
    });
    return redirect(loginProblem("failed", returnTo), "");
  }
}
