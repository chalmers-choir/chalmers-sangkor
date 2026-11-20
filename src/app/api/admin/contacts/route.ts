import { mutateContacts, ownerContacts } from "@/features/contacts/server";
import { adminRoute, readOwnerPost } from "@/lib/admin-http";

export const GET = adminRoute((request) => ownerContacts(request.headers));

export const POST = adminRoute(async (request) =>
  mutateContacts(request.headers, await readOwnerPost(request)),
);
