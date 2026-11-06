import { NextResponse, type NextRequest } from "next/server";
import {
  AdminAccessError,
  clearWebsiteCookies,
  refreshWebsiteSession,
  websiteAuthCookieNames,
} from "@/lib/auth/server";

function privateHeaders<T extends Response>(response: T) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

function cookieHeader(headers: Headers, name: string, value: string) {
  const kept = (headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith(`${name}=`));
  kept.push(`${name}=${encodeURIComponent(value)}`);
  return kept.join("; ");
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const adminPage =
    path.startsWith("/admin/") && !path.startsWith("/admin/login/");
  const signedUploadCallback =
    path.replace(/\/+$/, "") === "/api/admin/media/upload" &&
    request.method === "POST";
  const adminApi = path.startsWith("/api/admin/") && !signedUploadCallback;
  if (adminPage || adminApi) {
    try {
      const { actor, cookie, cookieMaxAge } = await refreshWebsiteSession(
        request.headers,
      );
      const isShell = path.replace(/\/+$/, "") === "/admin";
      if (isShell && !actor.permissions.includes("website.access")) {
        if (adminApi)
          return privateHeaders(
            Response.json(
              { error: "Website permission required" },
              { status: 403 },
            ),
          );
        return privateHeaders(
          NextResponse.redirect(
            new URL("/admin/login/?error=denied", request.url),
          ),
        );
      }

      const requestHeaders = new Headers(request.headers);
      if (cookie)
        requestHeaders.set(
          "cookie",
          cookieHeader(requestHeaders, websiteAuthCookieNames.session, cookie),
        );
      const response = privateHeaders(
        NextResponse.next({ request: { headers: requestHeaders } }),
      );
      if (cookie) {
        response.cookies.set(websiteAuthCookieNames.session, cookie, {
          path: "/",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: cookieMaxAge,
        });
      }
      return response;
    } catch (error) {
      if (!(error instanceof AdminAccessError)) throw error;
      if (adminApi) {
        const response = privateHeaders(
          Response.json({ error: error.message }, { status: error.status }),
        );
        if (error.status === 401) clearWebsiteCookies(response.headers);
        return response;
      }
      if (error.status === 503)
        return privateHeaders(
          new Response(error.message, {
            status: 503,
            headers: { "Retry-After": "30" },
          }),
        );
      const destination =
        error.status === 403
          ? "/admin/login/?error=denied"
          : `/admin/login/?returnTo=${encodeURIComponent(path + request.nextUrl.search)}`;
      const response = privateHeaders(
        NextResponse.redirect(new URL(destination, request.url)),
      );
      if (error.status === 401) clearWebsiteCookies(response.headers);
      return response;
    }
  }

  if (
    path.startsWith("/admin/") ||
    path.startsWith("/api/auth/") ||
    path.startsWith("/api/admin/")
  )
    return privateHeaders(NextResponse.next());
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/auth/:path*"],
};
