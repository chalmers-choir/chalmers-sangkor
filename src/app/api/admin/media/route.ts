import {
  ownerImages,
  ownerMediaWrite,
  library,
  mediaFailure,
  prepareUpload,
} from "@/features/media/server";
import { log } from "@/lib/log";

export async function GET(request: Request) {
  try {
    return Response.json(await ownerImages(request.headers));
  } catch (error) {
    return mediaFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    const { actorId } = await ownerMediaWrite(request);
    const input = await request.json();
    if (input.operation === "remove" && typeof input.id === "string") {
      const result = await library().remove(input.id);
      log.info("media.deleted", { imageId: input.id, actorId, ...result });
      return Response.json(result);
    }
    if (input.operation === "prepare")
      return Response.json(await prepareUpload(input));
    if (
      input.operation === "metadata" &&
      typeof input.id === "string" &&
      /^[a-f0-9-]{36}$/.test(input.id) &&
      Number.isSafeInteger(input.expected) &&
      input.expected > 0
    ) {
      const image = await library().metadata(input.id, input.expected, input);
      log.info("media.updated", { imageId: input.id, actorId });
      return Response.json(image);
    }
    if (input.operation === "recover" && typeof input.id === "string") {
      const pending = await library().pending(input.id);
      if (pending.deletionPending)
        return Response.json(
          {
            error:
              "Bilden håller på att tas bort. Använd borttagningens återförsök.",
          },
          { status: 409 },
        );
      await library().complete(pending.id, pending.pathname);
      log.info("media.uploaded", { imageId: pending.id, actorId });
      return Response.json({ ready: true });
    }
    return Response.json({ error: "Ogiltig åtgärd." }, { status: 422 });
  } catch (error) {
    return mediaFailure(error);
  }
}
