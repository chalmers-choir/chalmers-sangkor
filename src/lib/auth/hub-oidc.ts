import "server-only";
import type { NextRequest } from "next/server";
import * as oidc from "openid-client";

import { adminActor } from "@/db/schema";
import { serverDatabase } from "@/db/server";

import { isSessionToken, startSession } from "./credentials";
import { hubOidcSettings } from "./hub-oidc-settings";
import { sessionCookie, siteUrl } from "./server";

const callbackPath = "/api/admin/oidc/callback/";
const failurePath = "/admin/login/?hub=failed";
const deniedPath = "/admin/login/?hub=denied";
const websiteAdminClaim = "https://chalmerssangkor.se/claims/website-admin";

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
    { timeout: 10, execute: [oidc.enableNonRepudiationChecks] },
  );
  if (config.serverMetadata().issuer !== settings.issuer) {
    throw new Error("CSK Hub discovery issuer mismatch");
  }
  return config;
}

export async function beginHubSignIn() {
  const settings = hubOidcSettings();
  if (!settings) return redirect(failurePath);

  try {
    const config = await discoverHub(settings);
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const authorization = oidc.buildAuthorizationUrl(config, {
      redirect_uri: new URL(callbackPath, siteUrl()).href,
      scope: "openid profile csk:website",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
      nonce,
    });

    return redirect(authorization.href, [verifier, state, nonce].join("."));
  } catch {
    console.error("Could not start CSK Hub sign-in.");
    return redirect(failurePath);
  }
}

export async function finishHubSignIn(request: NextRequest) {
  const settings = hubOidcSettings();
  if (!settings) return redirect(failurePath);

  const transaction = request.cookies.get(transactionCookieName())?.value;
  const [verifier, state, nonce, extra] = transaction?.split(".") ?? [];
  if (extra !== undefined || ![verifier, state, nonce].every(isSessionToken)) {
    return redirect(failurePath, "");
  }

  const callback = new URL(callbackPath, siteUrl());
  callback.search = request.nextUrl.search;
  if (
    callback.searchParams.get("state") !== state ||
    callback.searchParams.has("error")
  ) {
    return redirect(failurePath, "");
  }

  try {
    const config = await discoverHub(settings);
    const tokens = await oidc.authorizationCodeGrant(config, callback, {
      pkceCodeVerifier: verifier,
      expectedState: state,
      expectedNonce: nonce,
    });
    const claims = tokens.claims();
    if (!claims?.sub) return redirect(failurePath, "");

    const profile = await oidc.fetchUserInfo(
      config,
      tokens.access_token,
      claims.sub,
    );
    if (profile[websiteAdminClaim] !== true) return redirect(deniedPath, "");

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
      return startSession(tx, actor.id, { hubAuthorized: true });
    });

    const response = redirect("/admin/", "");
    response.headers.append(
      "Set-Cookie",
      sessionCookie(session.token, session.expiresAt),
    );
    return response;
  } catch {
    console.error("Could not complete CSK Hub sign-in.");
    return redirect(failurePath, "");
  }
}
