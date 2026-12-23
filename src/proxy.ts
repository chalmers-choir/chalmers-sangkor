import { NextResponse, type NextRequest } from "next/server";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
import { log } from "@/lib/log";

// Privacy headers are independent of authorization, which stays beside each operation.
export async function proxy(request: NextRequest) {
  if (
    (request.nextUrl.pathname === "/changelog/" ||
      request.nextUrl.pathname.startsWith("/admin/")) &&
    !request.nextUrl.pathname.startsWith("/admin/login")
  ) {
    try {
      await requireWebsiteOwner(request.headers);
    } catch (error) {
      if (!(error instanceof AdminAccessError)) {
        // Next.js doesn't pass errors from this file to `onRequestError`.
        log.error("request.failed", { routeType: "proxy", err: error });
        throw error;
      }
      const login = new URL("/admin/login/", request.url);
      login.searchParams.set(
        "returnTo",
        request.nextUrl.pathname + request.nextUrl.search,
      );
      const response = NextResponse.redirect(login);
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
      response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      return response;
    }
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

export const config = {
  matcher: ["/changelog", "/admin/:path*", "/api/admin/:path*"],
};
