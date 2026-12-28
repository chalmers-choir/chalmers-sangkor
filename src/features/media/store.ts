import { and, eq, or, sql, type SQLWrapper } from "drizzle-orm";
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
import type { Storage } from "@chalmers-choir/storage";
import { managedImages } from "./storage";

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

export function mediaStore(db: PublicationDatabase, objects: Storage) {
  const files = managedImages(db, objects);
  const library = {
    async cleanup() {
      // Expired reservations have no file reference and are no longer completable.
      await db
        .update(mediaVersions)
        .set({ deletionPending: true })
        .where(
          and(
            eq(mediaVersions.ready, false),
            eq(mediaVersions.deletionPending, false),
            sql`${mediaVersions.expiresAt} <= now()`,
          ),
        );
      return files.cleanup();
    },
    check: files.check,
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
            contentType: contentType as string,
            size: input.size as number,
            alt,
            credit,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          })
          .onConflictDoNothing();
      });
      return { id };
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
    async complete(id: string, upload?: Request) {
      const row = await library.pending(id);
      if (row.deletionPending)
        throw new PublicationError("Bilden är borttagen.", 409);
      if (row.ready) return;
      if (!upload)
        throw new PublicationError(
          "Originalet är inte tillgängligt ännu. Ladda upp igen.",
          409,
        );
      if (
        row.expiresAt.getTime() <= Date.now() ||
        upload.headers.has("content-encoding") ||
        upload.headers.get("content-type") !== row.contentType ||
        !upload.body
      )
        throw new PublicationError("Ogiltig uppladdning.", 422);
      const { data, width, height } = await db.transaction(async (tx) => {
        // Bound peak decode memory across concurrent application processes.
        await tx.execute(sql`select pg_advisory_xact_lock(72162401)`);
        const reader = upload.body!.getReader();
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
        return { data, width, height };
      });
      // The shared package writes and verifies bytes before its attach transaction.
      // A concurrent retry may have attached the same reservation already.
      const alreadyCompleted = new Error("Upload already completed");
      try {
        await files.save(data, row.contentType, async (tx, fileId) => {
          const [current] = await tx
            .select()
            .from(mediaVersions)
            .where(eq(mediaVersions.id, id))
            .for("update");
          if (
            !current ||
            current.deletionPending ||
            current.expiresAt.getTime() <= Date.now()
          )
            throw new PublicationError("Ogiltig uppladdning.", 422);
          if (current.ready) throw alreadyCompleted;
          await tx
            .update(mediaVersions)
            .set({ ready: true, fileId, width, height })
            .where(eq(mediaVersions.id, id));
        });
      } catch (error) {
        if (error !== alreadyCompleted) throw error;
      }
    },
    async list(): Promise<LibraryImage[]> {
      const rows = await db
        .select(exposed)
        .from(mediaVersions)
        .where(eq(mediaVersions.ready, true))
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
    async remove(id: string) {
      if (!/^[a-f0-9-]{36}$/.test(id))
        throw new PublicationError("Bilden saknas.", 404);
      return db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(mediaVersions)
          .where(eq(mediaVersions.id, id))
          .for("update");
        if (!row) throw new PublicationError("Bilden saknas.", 404);
        if (row.deletionPending) return { removed: true };
        // Saved and published placements share-lock this row before attaching it.
        if ((await imageUsage(tx, id)).length)
          throw new PublicationError(
            "Bilden används i ett utkast eller en publicering. Byt bild där först.",
            409,
          );
        if (!row.ready && row.expiresAt.getTime() > Date.now())
          throw new PublicationError(
            "Uppladdningen pågår. Vänta tills den har löpt ut.",
            409,
          );
        await tx
          .update(mediaVersions)
          .set({ ready: false, fileId: null, deletionPending: true })
          .where(eq(mediaVersions.id, id));
        if (row.fileId) await files.retire(tx, row.fileId);
        return { removed: true };
      });
    },
    ...imageDelivery(db, files),
  };
  return library;
}
