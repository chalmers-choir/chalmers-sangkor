import { revalidatePath, revalidateTag } from "next/cache";
import {
  ownerConcert,
  ownerConcerts,
  mutateConcert,
} from "@/lib/concerts/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError, requireWebsitePermission } from "@/lib/auth/server";
function failure(error: unknown) {
  if (error instanceof PublicationError || error instanceof AdminAccessError)
    return Response.json({ error: error.message }, { status: error.status });
  throw error;
}
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    return Response.json(
      url.searchParams.has("collection")
        ? await ownerConcerts(request.headers)
        : await ownerConcert(
            request.headers,
            url.searchParams.get("id") ?? undefined,
          ),
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    await requireWebsitePermission(request.headers, "concert.manage");
    if (
      request.headers.get("origin") !== new URL(process.env.WEBSITE_URL!).origin
    )
      return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
    const input = await request.json();
    if (
      !input ||
      typeof input !== "object" ||
      !["create", "save", "publish", "hide", "show", "refresh"].includes(
        input.operation,
      ) ||
      (input.operation !== "create" &&
        (!Number.isSafeInteger(input.expected) || input.expected < 1))
    )
      return Response.json({ error: "Ogiltig åtgärd." }, { status: 422 });
    return Response.json(
      await mutateConcert(
        request.headers,
        input.operation,
        input.expected,
        input.content,
        async (paths) => {
          revalidateTag("publications", { expire: 0 });
          for (const path of paths) revalidatePath(path);
        },
        input.id,
      ),
    );
  } catch (error) {
    if (error instanceof SyntaxError)
      return Response.json({ error: "Ogiltig begäran." }, { status: 400 });
    return failure(error);
  }
}
