import { refreshConcerts } from "@/features/concerts/server";
import { revalidationSettings } from "@/features/concerts/revalidation-settings";
import { authorizeRevalidation } from "@/features/concerts/revalidation";
import { log } from "@/lib/log";
import { withRequestId } from "@/lib/request-id";

const noStore = { "Cache-Control": "no-store" };

/** Bookie calls this after an Organizer changes something the site shows. */
export function POST(request: Request) {
  return withRequestId(request, () => revalidate(request));
}

async function revalidate(request: Request) {
  const settings = revalidationSettings();
  if (!settings) {
    log.error("concerts.revalidation_not_configured");
    return new Response(null, { status: 503, headers: noStore });
  }

  let access;
  try {
    access = await authorizeRevalidation(
      request.headers.get("authorization"),
      settings,
    );
  } catch (error) {
    log.error("auth.hub_keys_unavailable", { err: error });
    return new Response(null, { status: 503, headers: noStore });
  }
  if (access === "unauthorized") {
    return new Response(null, {
      status: 401,
      headers: { ...noStore, "WWW-Authenticate": "Bearer" },
    });
  }
  if (access === "forbidden") {
    return new Response(null, {
      status: 403,
      headers: {
        ...noStore,
        "WWW-Authenticate": 'Bearer error="insufficient_scope"',
      },
    });
  }

  refreshConcerts();
  log.info("concerts.revalidation_requested");

  return new Response(null, { status: 204, headers: noStore });
}
