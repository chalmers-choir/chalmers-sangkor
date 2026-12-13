import { beginHubSignIn } from "@/lib/auth/hub-oidc";
import { isSameOrigin } from "@/lib/auth/server";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  return beginHubSignIn(form?.get("returnTo"));
}
