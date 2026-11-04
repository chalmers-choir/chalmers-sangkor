import {
  ownerImages,
  ownerMediaWrite,
  library,
  mediaFailure,
} from "@/lib/media/server";
export async function GET(request: Request) {
  try {
    return Response.json(await ownerImages(request.headers));
  } catch (error) {
    return mediaFailure(error);
  }
}
export async function POST(request: Request) {
  try {
    await ownerMediaWrite(request);
    const input = await request.json();
    if (input.operation === "prepare")
      return Response.json(await library().prepare(input));
    if (
      input.operation === "metadata" &&
      typeof input.id === "string" &&
      /^[a-f0-9-]{36}$/.test(input.id) &&
      Number.isSafeInteger(input.expected) &&
      input.expected > 0
    )
      return Response.json(
        await library().metadata(input.id, input.expected, input),
      );
    if (input.operation === "recover" && typeof input.id === "string") {
      const pending = await library().pending(input.id);
      await library().complete(pending.id, pending.pathname);
      return Response.json({ ready: true });
    }
    return Response.json({ error: "Ogiltig åtgärd." }, { status: 422 });
  } catch (error) {
    return mediaFailure(error);
  }
}
