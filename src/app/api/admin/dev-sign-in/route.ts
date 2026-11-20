import { devSignIn, devSignInEnabled, type DevRole } from "@/lib/auth/dev";
import { isSameOrigin, sessionCookie } from "@/lib/auth/server";

export async function POST(request: Request) {
  if (!devSignInEnabled()) return new Response(null, { status: 404 });
  if (!isSameOrigin(request))
    return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
  const { role } = (await request.json().catch(() => ({}))) as {
    role?: unknown;
  };
  if (role !== "owner" && role !== "non-owner")
    return Response.json({ error: "Okänd roll." }, { status: 400 });
  const session = await devSignIn(role satisfies DevRole);
  return Response.json(
    {},
    {
      headers: {
        "Set-Cookie": sessionCookie(session.token, session.expiresAt),
      },
    },
  );
}
