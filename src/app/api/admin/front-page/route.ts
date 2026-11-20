import { mutateFrontPage, ownerFrontPage } from "@/features/front-page/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute((request) => ownerFrontPage(request.headers));

export const POST = adminRoute(async (request) =>
  mutateFrontPage(request.headers, await readOwnerPost(request)),
);
