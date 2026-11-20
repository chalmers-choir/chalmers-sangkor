import { deliverImage } from "@/features/media/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return deliverImage(request, (await context.params).id, true);
}
