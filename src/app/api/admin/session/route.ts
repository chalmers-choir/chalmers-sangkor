import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
export async function GET(request: Request) {
  try {
    const { user } = await requireWebsiteOwner(request.headers);
    return Response.json({ user: { name: user.name, email: user.email } });
  } catch (error) {
    if (error instanceof AdminAccessError)
      return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
