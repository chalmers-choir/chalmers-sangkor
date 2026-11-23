import { adminRoute } from "@/lib/admin-http";
import { requireWebsiteOwner } from "@/lib/auth/server";

export const GET = adminRoute(async (request) => {
  const { actorId, displayName } = await requireWebsiteOwner(request.headers);
  return { actor: { id: actorId, name: displayName } };
});
