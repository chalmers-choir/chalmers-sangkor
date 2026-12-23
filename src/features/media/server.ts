import "server-only";
import { serverDatabase } from "@/db/server";
import { ownerFacingError } from "@/lib/admin-http";
import {
  AdminAccessError,
  isSameOrigin,
  requireWebsiteOwner,
} from "@/lib/auth/server";
import { log } from "@/lib/log";
import { mediaStore, uploadPathname } from "./store";
import { presignUpload, privateStorage } from "./storage";

export function library() {
  return mediaStore(serverDatabase(), privateStorage, log);
}

export async function ownerImages(headers: Headers) {
  await requireWebsiteOwner(headers);
  return library().list();
}

export async function ownerMediaWrite(request: Request) {
  const owner = await requireWebsiteOwner(request.headers);
  if (!isSameOrigin(request)) throw new AdminAccessError(403);
  return owner;
}

export function mediaFailure(error: unknown) {
  const known = ownerFacingError(error);
  if (known) {
    return Response.json({ error: known.message }, { status: known.status });
  }

  // Storage credentials and locations never belong in responses.
  log.error("media.operation_failed", { err: error });
  return Response.json(
    { error: "Bildtjänsten kunde inte slutföra åtgärden. Försök igen." },
    { status: 503 },
  );
}

/**
 * Reserve an upload and sign a URL for it. The browser PUTs the original there, then asks for the
 * `recover` check, which validates the bytes and publishes them under the version's own key.
 */
export async function prepareUpload(
  input: Parameters<ReturnType<typeof library>["prepare"]>[0],
) {
  const prepared = await library().prepare(input);
  const pending = await library().pending(prepared.id);
  const seconds = Math.floor((pending.expiresAt.getTime() - Date.now()) / 1000);
  return {
    ...prepared,
    uploadUrl: await presignUpload(
      uploadPathname(prepared.id),
      pending.contentType,
      Math.max(seconds, 1),
    ),
  };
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
    if (preview) await requireWebsiteOwner(request.headers);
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
    if (result.statusCode !== 200 && result.statusCode !== 304) {
      log.error("media.delivery_failed", {
        imageId: id,
        status: result.statusCode,
      });
      return new Response(null, { status: 502, headers });
    }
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
