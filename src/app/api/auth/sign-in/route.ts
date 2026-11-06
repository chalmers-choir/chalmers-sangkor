import { startHubLogin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    return await startHubLogin(request);
  } catch {
    return new Response("CSK Hub sign-in is not available right now.", {
      status: 503,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
}
