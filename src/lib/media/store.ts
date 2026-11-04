import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { media, mediaVersions, publicationUnits } from "@/db/schema";
import type { PublicationDatabase } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
import { imageTypes, maximumImageBytes, type LibraryImage } from "./contract";
import type { ImageStorage } from "./storage";
function editorial(value: unknown, required = true) {
  if (!required && value === undefined) return "";
  if (
    typeof value !== "string" ||
    (required && !value.trim()) ||
    value.length > 1000
  )
    throw new PublicationError(
      "Ange bildbeskrivning och kontrollera bildtexterna (högst 1 000 tecken).",
      422,
    );
  return value.trim();
}
const exposed = {
  id: mediaVersions.id,
  mediaId: mediaVersions.mediaId,
  alt: mediaVersions.alt,
  credit: mediaVersions.credit,
  revision: mediaVersions.revision,
  width: mediaVersions.width,
  height: mediaVersions.height,
  contentType: mediaVersions.contentType,
  size: mediaVersions.size,
};
export function mediaStore(db: PublicationDatabase, storage: ImageStorage) {
  return {
    async prepare(
      input: {
        alt: unknown;
        credit: unknown;
        contentType: unknown;
        size: unknown;
      },
      identity?: { id: string; mediaId: string },
    ) {
      const alt = editorial(input.alt),
        credit = editorial(input.credit, false);
      const contentType = input.contentType;
      if (
        !imageTypes.includes(contentType as (typeof imageTypes)[number]) ||
        !Number.isSafeInteger(input.size) ||
        (input.size as number) < 1 ||
        (input.size as number) > maximumImageBytes
      )
        throw new PublicationError(
          "Välj JPEG, PNG eller WebP, högst 12 MB.",
          422,
        );
      const id = identity?.id ?? crypto.randomUUID(),
        mediaId = identity?.mediaId ?? crypto.randomUUID();
      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[contentType as (typeof imageTypes)[number]];
      const pathname = `images/${id}.${extension}`;
      await db.transaction(async (tx) => {
        await tx.insert(media).values({ id: mediaId }).onConflictDoNothing();
        await tx
          .insert(mediaVersions)
          .values({
            id,
            mediaId,
            pathname,
            contentType: contentType as string,
            size: input.size as number,
            alt,
            credit,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          })
          .onConflictDoNothing();
      });
      return { id, pathname };
    },
    async pending(id: string) {
      if (!/^[a-f0-9-]{36}$/.test(id))
        throw new PublicationError("Bilden saknas.", 404);
      const [row] = await db
        .select()
        .from(mediaVersions)
        .where(eq(mediaVersions.id, id));
      if (!row) throw new PublicationError("Bilden saknas.", 404);
      return row;
    },
    async complete(id: string, pathname: string) {
      // The caller is a verified SDK callback or an authorized owner recovery.
      // Lock before reading bytes so concurrent callback retries commit once.
      await db.transaction(async (tx) => {
        if (!/^[a-f0-9-]{36}$/.test(id))
          throw new PublicationError("Ogiltig uppladdning.", 422);
        const [row] = await tx
          .select()
          .from(mediaVersions)
          .where(eq(mediaVersions.id, id))
          .for("update");
        if (!row || row.pathname !== pathname)
          throw new PublicationError(
            "Uppladdningen stämmer inte med beställningen.",
            422,
          );
        if (row.ready) return;
        const result = await storage.get(row.pathname);
        if (!result || result.statusCode !== 200 || !result.stream)
          throw new PublicationError(
            "Originalet är inte tillgängligt ännu. Försök kontrollera igen.",
            409,
          );
        const reader = result.stream.getReader();
        const chunks: Uint8Array[] = [];
        let size = 0;
        try {
          while (true) {
            const next = await reader.read();
            if (next.done) break;
            size += next.value.length;
            if (size > maximumImageBytes || size > row.size)
              throw new PublicationError("Bilden är för stor.", 422);
            chunks.push(next.value);
          }
        } finally {
          await reader.cancel();
        }
        if (size !== row.size)
          throw new PublicationError("Originalets storlek stämmer inte.", 422);
        let width: number, height: number;
        try {
          const decoder = sharp(Buffer.concat(chunks), {
            limitInputPixels: 40_000_000,
            failOn: "warning",
          });
          const metadata = await decoder.metadata();
          const actualType = {
            jpeg: "image/jpeg",
            png: "image/png",
            webp: "image/webp",
          }[metadata.format as "jpeg" | "png" | "webp"];
          if (
            !actualType ||
            actualType !== row.contentType ||
            result.blob.contentType !== row.contentType ||
            (metadata.pages ?? 1) !== 1 ||
            !metadata.width ||
            !metadata.height ||
            metadata.width > 12000 ||
            metadata.height > 12000
          )
            throw new Error();
          // metadata alone doesn't prove that the encoded pixel data is valid.
          await decoder.raw().toBuffer();
          width = metadata.width;
          height = metadata.height;
        } catch {
          throw new PublicationError(
            "Originalet kunde inte avkodas som en giltig stillbild (högst 40 megapixel och 12 000 px per sida).",
            422,
          );
        }
        await tx
          .update(mediaVersions)
          .set({ ready: true, width, height })
          .where(eq(mediaVersions.id, id));
      });
    },
    async list(): Promise<LibraryImage[]> {
      return db
        .select(exposed)
        .from(mediaVersions)
        .where(eq(mediaVersions.ready, true))
        .orderBy(mediaVersions.createdAt);
    },
    async metadata(
      id: string,
      expected: number,
      input: { alt: unknown; credit: unknown },
    ) {
      const [row] = await db
        .update(mediaVersions)
        .set({
          alt: editorial(input.alt),
          credit: editorial(input.credit, false),
          revision: expected + 1,
        })
        .where(
          sql`${mediaVersions.id} = ${id} and ${mediaVersions.ready} and ${mediaVersions.revision} = ${expected}`,
        )
        .returning(exposed);
      if (!row)
        throw new PublicationError(
          "Bilden har ändrats. Läs in bildbiblioteket igen.",
        );
      return row;
    },
    async delivery(id: string, preview: boolean, ifNoneMatch?: string) {
      if (!/^[a-f0-9-]{36}$/.test(id)) return null;
      const [row] = await db
        .select()
        .from(mediaVersions)
        .where(eq(mediaVersions.id, id));
      if (!row?.ready) return null;
      if (!preview) {
        // Only current snapshots grant delivery; drafts and previous versions do not.
        // Recursive traversal supports the small content contracts without revealing object keys.
        const [reference] = await db
          .select({ id: publicationUnits.id })
          .from(publicationUnits)
          .where(
            sql`not ${publicationUnits.hidden} and jsonb_path_exists(${publicationUnits.current}, '$.**.image ? (@ == $address)', jsonb_build_object('address', ${`/media/${id}/`}::text))`,
          )
          .limit(1);
        if (!reference) return null;
      }
      const result = await storage.get(row.pathname, ifNoneMatch);
      if (!result) return null;
      return { ...result, contentType: row.contentType };
    },
  };
}
