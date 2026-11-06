import { clearWebsiteCookies, revokeWebsiteToken } from "@/lib/auth/server";

export async function POST(request: Request) {
  const origin = process.env.WEBSITE_URL
    ? new URL(process.env.WEBSITE_URL).origin
    : "";
  if (request.headers.get("origin") !== origin)
    return Response.json({ error: "Invalid request origin." }, { status: 403 });

  await revokeWebsiteToken(request.headers);
  return new Response(null, {
    status: 204,
    headers: clearWebsiteCookies(
      new Headers({ "Cache-Control": "private, no-store, max-age=0" }),
    ),
  });
}
