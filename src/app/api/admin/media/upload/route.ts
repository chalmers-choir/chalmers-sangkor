import { uploadRequest, mediaFailure } from "@/features/media/server";

export async function POST(request: Request) {
  try {
    return Response.json(await uploadRequest(request));
  } catch (error) {
    return mediaFailure(error);
  }
}
