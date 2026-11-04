import { and, eq } from "drizzle-orm";
import type { createDatabase } from "@/db/client";
import { publicationUnits as units } from "@/db/schema";
export type PublicationDatabase = ReturnType<typeof createDatabase>["db"];
export type PublicationTransaction = Parameters<
  Parameters<PublicationDatabase["transaction"]>[0]
>[0];
export type PublicationContract<T> = {
  parse(value: unknown): T;
  validateReferences(value: T, tx: PublicationTransaction): Promise<void>;
};
export class PublicationError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export function publicationStore<T>(
  db: PublicationDatabase,
  kind: string,
  contract: PublicationContract<T>,
) {
  const scope = (id: string) => and(eq(units.id, id), eq(units.kind, kind));
  function decode(row: typeof units.$inferSelect | undefined) {
    if (!row) throw new PublicationError("Innehållet saknas.", 404);
    return {
      id: row.id,
      version: row.version,
      working: contract.parse(row.working),
      current: row.current === null ? null : contract.parse(row.current),
      previous: row.previous === null ? null : contract.parse(row.previous),
      refreshPending: row.refreshRevision !== null,
      savedAt: row.savedAt.toISOString(),
      publishedAt: row.publishedAt?.toISOString() ?? null,
    };
  }
  const store = {
    async import(id: string, content: T, published: boolean, paths: string[]) {
      const value = contract.parse(content);
      await db.transaction(async (tx) => {
        await contract.validateReferences(value, tx);
        await tx
          .insert(units)
          .values({
            id,
            kind,
            working: value,
            current: published ? value : null,
            paths,
            publishedAt: published ? new Date() : null,
          })
          .onConflictDoNothing();
      });
    },
    async read(id: string) {
      return decode((await db.select().from(units).where(scope(id)))[0]);
    },
    async published(id: string) {
      const [row] = await db
        .select({ current: units.current })
        .from(units)
        .where(scope(id));
      return row?.current == null ? null : contract.parse(row.current);
    },
    async save(id: string, expected: number, input: unknown) {
      const working = contract.parse(input);
      return db.transaction(async (tx) => {
        // Future immutable media references must be locked/recorded here as well as activation.
        await contract.validateReferences(working, tx);
        const [row] = await tx
          .update(units)
          .set({ working, version: expected + 1, savedAt: new Date() })
          .where(and(scope(id), eq(units.version, expected)))
          .returning();
        if (!row)
          throw new PublicationError(
            "Innehållet har ändrats. Läs in den senaste versionen innan du sparar igen.",
          );
        return decode(row);
      });
    },
    async publish(id: string, expected: number) {
      return activate(id, expected, false);
    },
    async restore(id: string, expected: number) {
      return activate(id, expected, true);
    },
    async refresh(id: string, invalidate: (paths: string[]) => Promise<void>) {
      const [row] = await db.select().from(units).where(scope(id));
      if (!row) throw new PublicationError("Innehållet saknas.", 404);
      if (row.refreshRevision === null) return;
      await invalidate(row.paths);
      await db
        .update(units)
        .set({ refreshRevision: null })
        .where(and(scope(id), eq(units.refreshRevision, row.refreshRevision)));
    },
  };
  async function activate(id: string, expected: number, restore: boolean) {
    return db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(units)
        .where(scope(id))
        .for("update");
      if (!row || row.version !== expected)
        throw new PublicationError(
          "Innehållet har ändrats. Läs in den senaste versionen.",
        );
      const value = restore ? row.previous : row.working;
      if (value === null)
        throw new PublicationError("Det finns ingen tidigare publicering.");
      const parsed = contract.parse(value);
      await contract.validateReferences(parsed, tx);
      const [updated] = await tx
        .update(units)
        .set({
          current: parsed,
          previous: row.current,
          version: expected + 1,
          refreshRevision: expected + 1,
          publishedAt: new Date(),
        })
        .where(scope(id))
        .returning();
      return decode(updated);
    });
  }
  return store;
}
