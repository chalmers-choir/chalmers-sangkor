import { clearedSessionCookie, isSameOrigin, signOut } from "@/lib/auth/server";
import { logAdminSessionEvent } from "@/lib/posthog-logs";

export async function POST(request: Request) {
  if (!isSameOrigin(request))
    return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
  await signOut(request.headers);
  logAdminSessionEvent("signed_out");
  return Response.json(
    {},
    { headers: { "Set-Cookie": clearedSessionCookie() } },
  );
}
