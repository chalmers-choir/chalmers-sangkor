import {
  mutateConcert,
  ownerConcert,
  ownerConcerts,
} from "@/features/concerts/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

/** `?collection` lists every concert; otherwise reads one by `?id`. */
export const GET = adminRoute(async (request) => {
  const query = new URL(request.url).searchParams;
  if (query.has("collection")) return ownerConcerts(request.headers);

  return ownerConcert(request.headers, query.get("id") ?? undefined);
});

export const POST = adminRoute(async (request) =>
  mutateConcert(request.headers, await readOwnerPost(request)),
);
