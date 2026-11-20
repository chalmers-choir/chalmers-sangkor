import { mutateFaqs, ownerFaqs } from "@/features/faqs/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute((request) => ownerFaqs(request.headers));

export const POST = adminRoute(async (request) =>
  mutateFaqs(request.headers, await readOwnerPost(request)),
);
