import { beginHubSignIn } from "@/lib/auth/hub-oidc";
import { isSameOrigin } from "@/lib/auth/server";
import { withRequestId } from "@/lib/request-id";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  return withRequestId(request, () => beginHubSignIn(form?.get("returnTo")));
}
