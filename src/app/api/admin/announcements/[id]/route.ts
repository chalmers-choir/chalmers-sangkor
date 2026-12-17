import {
  deleteAnnouncement,
  mutateAnnouncement,
  ownerAnnouncement,
} from "@/features/announcements/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

type Context = RouteContext<"/api/admin/announcements/[id]">;

export const GET = adminRoute(async (request, { params }: Context) =>
  ownerAnnouncement(request.headers, (await params).id),
);

export const POST = adminRoute(async (request, { params }: Context) =>
  mutateAnnouncement(
    request.headers,
    (await params).id,
    await readOwnerPost(request),
  ),
);

export const DELETE = adminRoute(async (request, { params }: Context) =>
  deleteAnnouncement(
    request.headers,
    (await params).id,
    await readOwnerPost(request),
  ),
);
