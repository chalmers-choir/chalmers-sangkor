import { and, eq, or, sql, type SQLWrapper } from "drizzle-orm";
import type { log as serverLog } from "@/lib/log";
import sharp from "sharp";
import { choirs } from "@/content/site";
import { media, mediaVersions, publicationUnits } from "@/db/schema";
import type {
  PublicationDatabase,
  PublicationTransaction,
} from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
import {
  imageAddress,
  imageTypes,
  maximumImageBytes,
  type ImageUsage,
  type LibraryImage,
} from "./contract";
import { imageDelivery } from "./delivery";
import { hasImagePlacement } from "./placements";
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
  // Retained tombstones still count: deleting an old original never renumbers choices.
  fileVersion: sql<number>`(select count(*)::integer from media_version as sibling where sibling.media_id = "media_version"."media_id" and (sibling.created_at, sibling.id) <= ("media_version"."created_at", "media_version"."id"))`,
  deletionPending: mediaVersions.deletionPending,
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

async function imageUsage(
  db: PublicationDatabase | PublicationTransaction,
  id: string,
): Promise<ImageUsage[]> {
  const address = imageAddress(id);
  const matches = (column: SQLWrapper) => hasImagePlacement(column, address);
  const rows = await db
    .select({
      id: publicationUnits.id,
      kind: publicationUnits.kind,
      label: sql<string>`coalesce(${publicationUnits.working}->>'name', ${publicationUnits.working}->>'title', ${publicationUnits.id})`,
      working: matches(publicationUnits.working),
      current: matches(publicationUnits.current),
    })
    .from(publicationUnits)
    .where(
      or(matches(publicationUnits.working), matches(publicationUnits.current)),
    );
  return rows.flatMap((row) =>
    (["working", "current"] as const)
      .filter((snapshot) => row[snapshot])
      .map((snapshot) => ({
        unitId: row.id,
        label:
          choirs.find((choir) => row.id === `choir:${choir.id}`)?.name ??
          row.label,
        snapshot,
      })),
  );
}

/** Legacy pending uploads remain recoverable while old tickets drain. */
export function uploadPathname(id: string) {
  return `uploads/${id}`;
}

/** `log` is passed in because Node.js, which runs the browser tests, can't load the logging package. */
export function mediaStore(
  db: PublicationDatabase,
  storage: ImageStorage,
  log: Pick<typeof serverLog, "warn" | "error"> = console,
  retentionMs = 0,
) {
  const library = {
    async cleanup() {
      const due = await db
        .select({ id: mediaVersions.id })
        .from(mediaVersions)
        .where(
          and(
            eq(mediaVersions.ready, false),
            eq(mediaVersions.cleanupComplete, false),
            sql`${mediaVersions.expiresAt} < now() - interval '30 minutes'`,
          ),
        )
        .orderBy(mediaVersions.expiresAt)
        .limit(25);
      for (const { id } of due) {
        try {
          await library.remove(id);
        } catch (error) {
          log.error("media.cleanup_failed", { imageId: id, err: error });
        }
      }
      return due.length;
    },
    async prepare(
      input: {
        alt: unknown;
        credit: unknown;
        contentType: unknown;
        size: unknown;
        replaces?: unknown;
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
      const id = identity?.id ?? crypto.randomUUID();
      let mediaId = identity?.mediaId ?? crypto.randomUUID();
      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[contentType as (typeof imageTypes)[number]];
      const pathname = `images/${id}.${extension}`;
      await db.transaction(async (tx) => {
        if (input.replaces !== undefined) {
          if (
            typeof input.replaces !== "string" ||
            !/^[a-f0-9-]{36}$/.test(input.replaces)
          )
            throw new PublicationError("Välj en befintlig bildversion.", 422);
          const [original] = await tx
            .select()
            .from(mediaVersions)
            .where(eq(mediaVersions.id, input.replaces))
            .for("share");
          if (!original?.ready || original.deletionPending)
            throw new PublicationError(
              "Bildversionen kan inte ersättas. Läs in biblioteket igen.",
              409,
            );
          mediaId = original.mediaId;
        }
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
    async complete(id: string, pathname: string, upload?: Request) {
      // The caller is an authorized owner, after uploading, or a server-side import.
      // Lock before reading bytes so concurrent checks commit once.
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
        // A late check must not bring a deleted image back.
        if (row.deletionPending) return;
        if (row.ready) return;
        if (
          upload &&
          (row.expiresAt.getTime() <= Date.now() ||
            upload.headers.has("content-encoding") ||
            upload.headers.get("content-type") !== row.contentType ||
            !upload.body)
        )
          throw new PublicationError("Ogiltig uppladdning.", 422);
        // Prefer authenticated bytes, then recover a legacy staging object or a verified write.
        // Without one (a server-side import), check the original where it already is.
        const staged = upload
          ? {
              statusCode: 200,
              stream: upload.body,
              blob: { contentType: row.contentType },
            }
          : storage.put
            ? await storage.get(uploadPathname(row.id))
            : null;
        const result =
          staged?.statusCode === 200 ? staged : await storage.get(row.pathname);
        if (!result || result.statusCode !== 200 || !result.stream)
          throw new PublicationError(
            "Originalet är inte tillgängligt ännu. Försök kontrollera igen.",
            409,
          );
        const reader = result.stream.getReader();
        const data = Buffer.alloc(row.size);
        let size = 0;
        try {
          while (true) {
            const next = await reader.read();
            if (next.done) break;
            size += next.value.length;
            if (size > maximumImageBytes || size > row.size)
              throw new PublicationError("Bilden är för stor.", 422);
            data.set(next.value, size - next.value.length);
          }
        } finally {
          await reader.cancel();
        }
        if (size !== row.size)
          throw new PublicationError("Originalets storlek stämmer inte.", 422);
        // Bound peak decode memory across concurrent application processes.
        await tx.execute(sql`select pg_advisory_xact_lock(72162401)`);
        let width: number, height: number;
        try {
          const decoder = sharp(data, {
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
        if (staged === result)
          // Publish exactly the checked bytes; the upload URL can't reach this key.
          await storage.put!(row.pathname, data, row.contentType);
        await tx
          .update(mediaVersions)
          .set({ ready: true, width, height })
          .where(eq(mediaVersions.id, id));
      });
      if (storage.put && storage.del)
        await storage.del(uploadPathname(id)).catch((error: unknown) => {
          // A leftover upload is never served; the next cleanup can retry.
          log.warn("media.upload_not_deleted", { imageId: id, err: error });
        });
    },
    async list(): Promise<LibraryImage[]> {
      const rows = await db
        .select(exposed)
        .from(mediaVersions)
        .where(
          or(
            eq(mediaVersions.ready, true),
            and(
              eq(mediaVersions.deletionPending, true),
              eq(mediaVersions.cleanupComplete, false),
              sql`${mediaVersions.expiresAt} <= now()`,
            ),
          ),
        )
        .orderBy(mediaVersions.createdAt);
      return Promise.all(
        rows.map(async (row) => ({
          ...row,
          usage: await imageUsage(db, row.id),
        })),
      );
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
      return { ...row, usage: await imageUsage(db, id) };
    },
    /**
     * Makes the image unusable, then deletes its files. If storage fails, `removed` is false and the
     * image stays in the library, so that the owner can try again.
     */
    async remove(id: string) {
      if (!/^[a-f0-9-]{36}$/.test(id))
        throw new PublicationError("Bilden saknas.", 404);
      await db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(mediaVersions)
          .where(eq(mediaVersions.id, id))
          .for("update");
        if (!row) throw new PublicationError("Bilden saknas.", 404);
        // Publication/save/import holds a share lock on this same version.
        // Once the tombstone commits, no new reference or callback can revive it.
        if ((await imageUsage(tx, id)).length)
          throw new PublicationError(
            "Bilden används i ett utkast eller en publicering. Byt bild där först.",
            409,
          );
        if (
          !row.ready &&
          !row.deletionPending &&
          row.expiresAt.getTime() > Date.now()
        )
          throw new PublicationError(
            "Uppladdningen pågår. Vänta tills den har löpt ut.",
            409,
          );
        await tx
          .update(mediaVersions)
          .set({
            ready: false,
            deletionPending: true,
            cleanupComplete: false,
            // Once tombstoned the reservation expiry becomes the earliest safe purge time.
            expiresAt: row.deletionPending
              ? row.expiresAt
              : new Date(Date.now() + (row.ready ? retentionMs : 0)),
          })
          .where(eq(mediaVersions.id, id));
      });
      return db.transaction(async (tx) => {
        // One attempt at a time, so that their results are saved in order.
        const [row] = await tx
          .select()
          .from(mediaVersions)
          .where(eq(mediaVersions.id, id))
          .for("update");
        if (!row?.deletionPending)
          throw new PublicationError("Bilden kan inte tas bort.", 409);
        if (row.expiresAt.getTime() > Date.now()) return { removed: true };
        if (row.cleanupComplete) return { removed: true };
        if ((await imageUsage(tx, id)).length)
          throw new PublicationError("Bilden används.", 409);
        let cleanupComplete = false;
        try {
          if (!storage.del) throw new Error("Storage cleanup unavailable");
          await storage.del(row.pathname);
          // The upload URL may still work, but it reaches only this key, which is never served.
          await storage.del(uploadPathname(id));
          cleanupComplete = true;
        } catch (error) {
          // Retain the server-owned key for an authorized retry.
          log.error("media.not_deleted", { imageId: id, err: error });
        }
        await tx
          .update(mediaVersions)
          .set({ cleanupComplete })
          .where(eq(mediaVersions.id, id));
        return { removed: cleanupComplete };
      });
    },
    ...imageDelivery(db, storage),
  };
  return library;
}
