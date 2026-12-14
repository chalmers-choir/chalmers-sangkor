import { revalidatePath, revalidateTag } from "next/cache";

import { bookieConcertsTag } from "@/features/concerts/server";
import { revalidationSettings } from "@/features/concerts/revalidation-settings";
import { authorizeRevalidation } from "@/features/concerts/revalidation";

const noStore = { "Cache-Control": "no-store" };

/** Bookie calls this after an Organizer changes something the site shows. */
export async function POST(request: Request) {
  const settings = revalidationSettings();
  if (!settings) {
    console.error("Concert revalidation is not configured.");
    return new Response(null, { status: 503, headers: noStore });
  }

  let access;
  try {
    access = await authorizeRevalidation(
      request.headers.get("authorization"),
      settings,
    );
  } catch (error) {
    console.error("Could not read CSK Hub's signing keys.", error);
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

  revalidateTag(bookieConcertsTag, { expire: 0 });
  for (const path of ["/", "/konserter/", "/sitemap.xml"]) {
    revalidatePath(path);
  }
  revalidatePath("/konserter/[slug]", "page");

  return new Response(null, { status: 204, headers: noStore });
}
