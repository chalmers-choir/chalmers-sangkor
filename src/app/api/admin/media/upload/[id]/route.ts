import {
  ownerMediaWrite,
  library,
  mediaFailure,
} from "@/features/media/server";
import { maximumImageBytes } from "@/features/media/contract";
import { log } from "@/lib/log";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let response: Response;
  try {
    const { actorId } = await ownerMediaWrite(request);
    const { id } = await params;
    const store = library();
    const row = await store.pending(id);
    if (row.deletionPending)
      response = Response.json(
        { error: "Bilden är borttagen." },
        { status: 409 },
      );
    else if (Number(request.headers.get("content-length")) > maximumImageBytes)
      response = Response.json(
        { error: "Bilden är för stor." },
        { status: 413 },
      );
    else {
      await store.complete(id, row.pathname, request);
      log.info("media.uploaded", { imageId: id, actorId });
      response = Response.json({ ready: true });
    }
  } catch (error) {
    response = mediaFailure(error);
  }
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
