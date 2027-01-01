import { NextResponse, type NextRequest } from "next/server";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
import { log } from "@/lib/log";
import { websiteRuntime } from "@/lib/runtime";

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPrivate =
    pathname === "/changelog/" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/admin/");
  if (isPrivate) return privateResponse(request);

  const response = NextResponse.next();
  // Read here, not in next.config.ts, because one image runs in every environment.
  const { reportedEnvironment: environment } = websiteRuntime();
  if (environment && environment !== "production")
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

/** Privacy headers are independent of authorization, which stays beside each operation. */
async function privateResponse(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const needsOwner =
    !pathname.startsWith("/api/") && !pathname.startsWith("/admin/login");
  if (needsOwner) {
    try {
      await requireWebsiteOwner(request.headers);
    } catch (error) {
      if (!(error instanceof AdminAccessError)) {
        // Next.js doesn't pass errors from this file to `onRequestError`.
        log.error("request.failed", { routeType: "proxy", err: error });
        throw error;
      }
      const login = new URL("/admin/login/", request.url);
      login.searchParams.set("returnTo", pathname + search);
      return NextResponse.redirect(login, { headers: privateHeaders });
    }
  }
  return NextResponse.next({ headers: privateHeaders });
}

export const config = {
  // The maintenance and browser error receivers guard their own bounded bodies,
  // rather than letting Next's Proxy clone the request.
  matcher: [
    "/((?!_next/|api/health|api/browser-errors/|api/admin/media/upload/|api/ops/maintenance/storage-cleanup/).*)",
  ],
};
