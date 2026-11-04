import { authServices } from "@/lib/auth/server";
export const dynamic = "force-dynamic";
function handle(request: Request) {
  // Public URLs retain trailing slashes; Better Auth's endpoint router does not.
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/\/+$/, "");
  return authServices().auth.handler(new Request(url, request));
}
export { handle as GET, handle as POST };
