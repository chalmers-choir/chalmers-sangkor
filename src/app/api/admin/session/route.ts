import { AdminAccessError, requireWebsitePermission } from "@/lib/auth/server";
export async function GET(request: Request) {
  try {
    const actor = await requireWebsitePermission(
      request.headers,
      "website.access",
    );
    return Response.json({
      identity: { issuer: actor.issuer, subject: actor.subject },
      permissions: actor.permissions,
    });
  } catch (error) {
    if (error instanceof AdminAccessError)
      return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
