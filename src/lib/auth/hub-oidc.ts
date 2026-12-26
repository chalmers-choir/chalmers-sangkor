import "server-only";
import type { NextRequest } from "next/server";
import {
  isLoginTransaction,
  loginLifetimeMs,
  type LoginTransaction,
} from "@chalmers-choir/auth";

import { adminActor } from "@/db/schema";
import { serverDatabase } from "@/db/server";
import { log } from "@/lib/log";

import { adminReturnPath } from "./admin-return-path";
import { authCookies, sessionCookie } from "./cookie-settings";
import { startSession, credentialDigest } from "./credentials";
import { consumeLogin, ensureLoginNotRevoked } from "./replay";
import { hubClient } from "./hub-client";
import { hubGrantsWebsiteAdmin } from "./hub-website-access";
import { hubOidcSettings } from "./hub-oidc-settings";

type WebsiteLogin = { transaction: LoginTransaction; returnTo: string };
function isWebsiteLogin(value: unknown): value is WebsiteLogin {
  if (!value || typeof value !== "object") return false;
  const login = value as Partial<WebsiteLogin>;
  return (
    typeof login.returnTo === "string" && isLoginTransaction(login.transaction)
  );
}

function loginProblem(hub: "failed" | "denied", returnTo = "/admin/") {
  const search = new URLSearchParams({ hub });
  if (returnTo !== "/admin/") search.set("returnTo", returnTo);
  return `/admin/login/?${search}`;
}

function redirect(location: string, cookie?: string) {
  const response = new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  if (cookie) response.headers.append("Set-Cookie", cookie);
  return response;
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
    const { authorization, transaction } = await hubClient(settings).begin();
    const cookies = authCookies();
    const signed = cookies.seal(
      "login",
      { transaction, returnTo },
      transaction.startedAt,
    );
    return redirect(
      authorization.href,
      cookies.set("login", signed, transaction.startedAt),
    );
  } catch {
    log.warn("auth.sign_in_failed", { method: "hub", reason: "start_failed" });
    return redirect(loginProblem("failed", returnTo));
  }
}

export async function finishHubSignIn(request: NextRequest) {
  const settings = hubOidcSettings();
  const cookies = authCookies();
  const cleared = cookies.clear("login");
  if (!settings) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "not_configured",
    });
    return redirect(loginProblem("failed"), cleared);
  }
  const login = cookies.open(
    "login",
    cookies.read("login", request.headers.get("cookie")),
    isWebsiteLogin,
  );
  if (!login) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "expired_or_invalid",
    });
    return redirect(loginProblem("failed"), cleared);
  }

  const { transaction } = login.data;
  const returnTo = adminReturnPath(login.data.returnTo);
  if (request.nextUrl.searchParams.get("state") !== transaction.state) {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "state_mismatch",
    });
    return redirect(loginProblem("failed", returnTo), cleared);
  }
  if (request.nextUrl.searchParams.has("error")) {
    try {
      await consumeLogin(
        serverDatabase(),
        credentialDigest(transaction.state),
        transaction.startedAt + loginLifetimeMs,
      );
    } catch {
      // The signed transaction is still cleared, without exposing database errors.
    }
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "refused_by_hub",
    });
    return redirect(loginProblem("failed", returnTo), cleared);
  }

  try {
    const { identity, profile } = await hubClient(settings).finish(
      request.nextUrl.search,
      transaction,
    );
    if (!profile || !hubGrantsWebsiteAdmin(profile)) {
      log.audit("auth.sign_in_denied", { method: "hub" });
      return redirect(loginProblem("denied", returnTo), cleared);
    }

    const displayName =
      typeof profile.name === "string" && profile.name.trim()
        ? profile.name.trim()
        : "CSK Hub";
    const session = await serverDatabase().transaction(async (tx) => {
      await ensureLoginNotRevoked(tx, identity, transaction.startedAt);
      const [actor] = await tx
        .insert(adminActor)
        .values({
          providerIssuer: identity.issuer,
          providerSubject: identity.subject,
          displayName,
        })
        .onConflictDoUpdate({
          target: [adminActor.providerIssuer, adminActor.providerSubject],
          set: { displayName },
        })
        .returning({ id: adminActor.id });
      const started = await startSession(tx, actor.id, {
        hubAuthorized: true,
        hubSessionId: identity.sid,
        hubLoginStartedAt: new Date(transaction.startedAt),
      });
      return { ...started, actorId: actor.id };
    });
    log.audit("auth.signed_in", { method: "hub", actorId: session.actorId });

    const response = redirect(returnTo, cleared);
    response.headers.append(
      "Set-Cookie",
      sessionCookie(session.token, session.expiresAt),
    );
    return response;
  } catch {
    log.warn("auth.sign_in_failed", {
      method: "hub",
      reason: "exchange_failed",
    });
    return redirect(loginProblem("failed", returnTo), cleared);
  }
}
