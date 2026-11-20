import {
  mutateRecruitment,
  ownerRecruitment,
} from "@/features/recruitment/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute((request) => ownerRecruitment(request.headers));

export const POST = adminRoute(async (request) =>
  mutateRecruitment(request.headers, await readOwnerPost(request)),
);
