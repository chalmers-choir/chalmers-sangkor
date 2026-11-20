import { mutateChoir, ownerChoir } from "@/features/choirs/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute(
  async (request, { params }: RouteContext<"/api/admin/choirs/[id]">) =>
    ownerChoir(request.headers, (await params).id),
);

export const POST = adminRoute(
  async (request, { params }: RouteContext<"/api/admin/choirs/[id]">) =>
    mutateChoir(
      request.headers,
      (await params).id,
      await readOwnerPost(request),
    ),
);
