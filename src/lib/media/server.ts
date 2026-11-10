import "server-only";
import { contentDatabase } from "@/db/server";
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
  // Private storage paths never belong in responses.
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
  const actor = await ownerMediaWrite(request, "media.upload");
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const pending = await library().pending(id);
  if (
    pending.ready ||
    pending.deletionPending ||
    pending.expiresAt.getTime() <= Date.now()
  )
    throw new PublicationError(
      "Uppladdningen har löpt ut. Välj filen igen.",
      409,
    );
  if (
    request.headers.get("content-type") !== pending.contentType ||
    !request.body
  )
    throw new PublicationError("Filtypen stämmer inte med beställningen.", 422);
  const deadline = Math.min(
    pending.expiresAt.getTime(),
    actor.permissionCheckedAt + 299_999,
    actor.sessionExpiresAt,
  );
  await library().constrainPending(id, new Date(deadline));
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > pending.size || Date.now() >= deadline)
        throw new PublicationError(
          "Filen är för stor eller uppladdningen har löpt ut.",
          422,
        );
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel();
  }
  if (size !== pending.size || Date.now() >= deadline)
    throw new PublicationError(
      "Filstorleken stämmer inte eller uppladdningen har löpt ut.",
      422,
    );
  await ownerMediaWrite(request, "media.upload");
  try {
    await privateStorage.put(
      pending.pathname,
      Buffer.concat(chunks),
      pending.contentType,
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    // A completed transfer may be retried after a lost response; never replace its bytes.
    const existing = await privateStorage.get(pending.pathname);
    if (
      !existing?.stream ||
      !Buffer.from(await new Response(existing.stream).arrayBuffer()).equals(
        Buffer.concat(chunks),
      )
    )
      throw new PublicationError(
        "Originalet finns redan. Välj filen igen.",
        409,
      );
  }
  await library().complete(id, pending.pathname);
  const completed = await library().pending(id);
  if (!completed.ready || completed.deletionPending)
    throw new PublicationError(
      "Uppladdningen har löpt ut. Välj filen igen.",
      409,
    );
  return { ready: true };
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
