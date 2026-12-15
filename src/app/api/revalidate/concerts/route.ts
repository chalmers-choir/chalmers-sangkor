import { refreshConcerts } from "@/features/concerts/server";

const noStore = { "Cache-Control": "no-store" };

/** Bookie calls this after an Organizer changes something the site shows. */
export async function POST() {
  refreshConcerts();

  return new Response(null, { status: 204, headers: noStore });
}
