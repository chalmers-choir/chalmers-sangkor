import { finishHubLogin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    return await finishHubLogin(request);
  } catch {
    return new Response("CSK Hub sign-in could not be completed. Try again.", {
      status: 503,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
}
