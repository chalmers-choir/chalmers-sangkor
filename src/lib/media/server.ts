import "server-only";
import { contentDatabase } from "@/db/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import {
  requireWebsitePermission,
  AdminAccessError,
  type WebsitePermission,
} from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";
import { mediaStore } from "./store";
import { privateStorage } from "./storage";
export function library() {
  return mediaStore(contentDatabase(), privateStorage);
}
export async function ownerImages(headers: Headers) {
  await requireWebsitePermission(headers, "media.manage");
  return library().list();
}
export async function editorImages(
  headers: Headers,
  permission: WebsitePermission,
) {
  const actor = await requireWebsitePermission(headers, permission);
  return actor.permissions.includes("media.manage") ? library().list() : [];
}
export async function ownerMediaWrite(
  request: Request,
  permission: WebsitePermission = "media.manage",
) {
  const actor = await requireWebsitePermission(request.headers, permission);
  if (
    request.headers.get("origin") !== new URL(process.env.WEBSITE_URL!).origin
  )
    throw new AdminAccessError(403);
  return actor;
}
export function mediaFailure(error: unknown) {
  if (error instanceof PublicationError || error instanceof AdminAccessError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError)
    return Response.json({ error: "Ogiltig begäran." }, { status: 400 });
  // Blob credentials/locations never belong in responses.
  console.error(
    "Private image operation failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return Response.json(
    { error: "Bildtjänsten kunde inte slutföra åtgärden. Försök igen." },
    { status: 503 },
  );
}
export async function uploadRequest(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  if (
    body?.type !== "blob.generate-client-token" &&
    body?.type !== "blob.upload-completed"
  )
    throw new PublicationError("Ogiltig uppladdning.", 422);
  // Provider callbacks are authenticated by the SDK signature, separately from browser sessions.
  return handleUpload({
    request,
    body,
    async onBeforeGenerateToken(pathname, payload) {
      const actor = await ownerMediaWrite(request, "media.upload");
      const pending = await library().pending(payload ?? "");
      if (
        pending.pathname !== pathname ||
        pending.ready ||
        pending.deletionPending ||
        pending.expiresAt.getTime() <= Date.now()
      )
        throw new PublicationError(
          "Uppladdningen har löpt ut eller stämmer inte. Välj filen igen.",
          422,
        );
      const validUntil = Math.min(
        pending.expiresAt.getTime(),
        actor.permissionCheckedAt + 299_999,
        actor.sessionExpiresAt,
      );
      if (validUntil <= Date.now())
        throw new PublicationError(
          "Behörigheten behöver kontrolleras igen innan uppladdningen kan starta. Försök igen.",
          503,
        );
      await library().constrainPending(pending.id, new Date(validUntil));
      return {
        allowedContentTypes: [pending.contentType],
        maximumSizeInBytes: pending.size,
        validUntil,
        addRandomSuffix: false,
        allowOverwrite: false,
        tokenPayload: pending.id,
      };
    },
    async onUploadCompleted({ blob, tokenPayload }) {
      if (!tokenPayload || !blob || typeof blob.pathname !== "string")
        throw new PublicationError("Ogiltig uppladdningsbekräftelse.", 422);
      await library().complete(tokenPayload, blob.pathname);
    },
  });
}
export async function deliverImage(
  request: Request,
  id: string,
  preview = false,
) {
  const headers = new Headers({
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
  });
  try {
    if (preview)
      await requireWebsitePermission(request.headers, "media.manage");
    const result = await library().delivery(
      id,
      preview,
      request.headers.get("if-none-match") ?? undefined,
    );
    if (!result) return new Response(null, { status: 404, headers });
    // On a cache miss, check current references before serving bytes or a 304.
    headers.set("ETag", result.blob.etag);
    headers.set("Content-Type", result.contentType);
    headers.set("Content-Disposition", "inline");
    if (result.statusCode !== 200 && result.statusCode !== 304)
      return new Response(null, { status: 502, headers });
    if (!preview)
      headers.set(
        "Cache-Control",
        "public, max-age=120, s-maxage=60, must-revalidate",
      );
    return new Response(result.statusCode === 304 ? null : result.stream, {
      status: result.statusCode,
      headers,
    });
  } catch (error) {
    const response = mediaFailure(error);
    for (const [key, value] of headers) response.headers.set(key, value);
    return response;
  }
}
