import { revalidatePath, revalidateTag } from "next/cache";
import { ownerChoir, mutateChoir } from "@/lib/choirs/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError, requireWebsitePermission } from "@/lib/auth/server";
function failure(error: unknown) {
  if (error instanceof PublicationError || error instanceof AdminAccessError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError)
    return Response.json({ error: "Ogiltig begäran." }, { status: 400 });
  throw error;
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    return Response.json(await ownerChoir(request.headers, (await params).id));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireWebsitePermission(request.headers, "choir.manage");
    if (
      request.headers.get("origin") !== new URL(process.env.WEBSITE_URL!).origin
    )
      return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
    const input = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input))
      return Response.json({ error: "Ogiltig åtgärd." }, { status: 422 });
    return Response.json(
      await mutateChoir(
        request.headers,
        (await params).id,
        input.operation,
        input.expected,
        input.content,
        async (paths) => {
          revalidateTag("publications", { expire: 0 });
          for (const path of paths) revalidatePath(path);
        },
      ),
    );
  } catch (e) {
    return failure(e);
  }
}
