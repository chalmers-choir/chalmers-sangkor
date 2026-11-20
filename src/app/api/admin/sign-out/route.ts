import { clearedSessionCookie, isSameOrigin, signOut } from "@/lib/auth/server";

export async function POST(request: Request) {
  if (!isSameOrigin(request))
    return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
  await signOut(request.headers);
  return Response.json(
    {},
    { headers: { "Set-Cookie": clearedSessionCookie() } },
  );
}
