import { adminRoute } from "@/lib/admin-http";
import { requireWebsiteOwner } from "@/lib/auth/server";

export const GET = adminRoute(async (request) => {
  const { displayName } = await requireWebsiteOwner(request.headers);
  return { actor: { name: displayName } };
});
