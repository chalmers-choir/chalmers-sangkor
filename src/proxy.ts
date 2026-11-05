import { NextResponse, type NextRequest } from "next/server";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
// Privacy headers are independent of authorization, which stays beside each operation.
export async function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname.startsWith("/admin/") &&
    !request.nextUrl.pathname.startsWith("/admin/login")
  ) {
    try {
      await requireWebsiteOwner(request.headers);
    } catch (error) {
      if (!(error instanceof AdminAccessError)) throw error;
      const response = NextResponse.redirect(
        new URL("/admin/login/", request.url),
      );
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
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/auth/:path*"],
};
