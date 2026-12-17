import {
  createAnnouncement,
  ownerAnnouncements,
} from "@/features/announcements/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute(async (request) =>
  ownerAnnouncements(request.headers),
);

export const POST = adminRoute(async (request) =>
  createAnnouncement(request.headers, await readOwnerPost(request)),
);
