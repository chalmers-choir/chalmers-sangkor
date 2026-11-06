import { revalidatePath, revalidateTag } from "next/cache";
import { ownerRecruitment, mutateRecruitment } from "@/lib/recruitment/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError, requireWebsitePermission } from "@/lib/auth/server";
function failure(error: unknown) {
  if (error instanceof PublicationError || error instanceof AdminAccessError)
    return Response.json({ error: error.message }, { status: error.status });
  throw error;
}
export async function GET(request: Request) {
  try {
    return Response.json(await ownerRecruitment(request.headers));
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    await requireWebsitePermission(request.headers, "recruitment.manage");
    if (
      request.headers.get("origin") !== new URL(process.env.WEBSITE_URL!).origin
    )
      return Response.json({ error: "Otillåtet ursprung." }, { status: 403 });
    const input = await request.json();
    if (
      !input ||
      typeof input !== "object" ||
      !["save", "publish", "refresh"].includes(input.operation) ||
      !Number.isSafeInteger(input.expected) ||
      input.expected < 1
    )
      return Response.json({ error: "Ogiltig åtgärd." }, { status: 422 });
    return Response.json(
      await mutateRecruitment(
        request.headers,
        input.operation,
        input.expected,
        input.content,
        async (paths) => {
          revalidateTag("publications", { expire: 0 });
          for (const path of paths) revalidatePath(path);
        },
      ),
    );
  } catch (error) {
    if (error instanceof SyntaxError)
      return Response.json({ error: "Ogiltig begäran." }, { status: 400 });
    return failure(error);
  }
}
