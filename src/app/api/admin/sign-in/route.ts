import { isSameOrigin, sessionCookie, signInWithCode } from "@/lib/auth/server";
import { logAdminSessionEvent } from "@/lib/posthog-logs";

// Accepts JSON from the login form, and a plain form post when JavaScript is off.
export async function POST(request: Request) {
  const json = request.headers
    .get("content-type")
    ?.startsWith("application/json");
  const reply = (status: number, location: string, cookie?: string) => {
    const response = json
      ? Response.json({}, { status })
      : new Response(null, {
          status: 303,
          // Relative, so the browser stays on the host it used (and holds the cookie for).
          headers: { Location: location },
        });
    if (cookie) response.headers.set("Set-Cookie", cookie);
    return response;
  };
  if (!isSameOrigin(request)) return reply(403, "/admin/login/");
  const code = json
    ? ((await request.json().catch(() => null)) as { code?: unknown } | null)
        ?.code
    : (await request.formData().catch(() => null))?.get("code");
  const session = typeof code === "string" ? await signInWithCode(code) : null;
  if (!session) return reply(401, "/admin/login/");
  logAdminSessionEvent("signed_in");
  return reply(200, "/admin/", sessionCookie(session.token, session.expiresAt));
}
