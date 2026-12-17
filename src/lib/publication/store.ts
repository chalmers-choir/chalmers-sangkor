import { and, eq, isNotNull } from "drizzle-orm";
import type { createDatabase } from "@/db/client";
import { publicationUnits as units } from "@/db/schema";

export type PublicationDatabase = ReturnType<typeof createDatabase>["db"];

export type PublicationTransaction = Parameters<
  Parameters<PublicationDatabase["transaction"]>[0]
>[0];

export type PublicationContract<T> = {
  parse(value: unknown): T;
  validateReferences?(value: T, tx: PublicationTransaction): Promise<void>;
  validatePublication?(value: T): void;
};

/** A unit as the owner sees it: the working draft beside the published version. */
export type PublicationState<T> = {
  id: string;
  hidden: boolean;
  version: number;
  working: T;
  current: T | null;
  refreshPending: boolean;
  savedAt: string;
  publishedAt: string | null;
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
  function decode(
    row: typeof units.$inferSelect | undefined,
  ): PublicationState<T> {
    if (!row) throw new PublicationError("Innehållet saknas.", 404);
    return {
      id: row.id,
      hidden: row.hidden,
      version: row.version,
      working: contract.parse(row.working),
      current: row.current === null ? null : contract.parse(row.current),
      refreshPending: row.refreshRevision !== null,
      savedAt: row.savedAt.toISOString(),
      publishedAt: row.publishedAt?.toISOString() ?? null,
    };
  }
  async function writeDraft(
    id: string,
    expected: number,
    prepare: (previous: unknown, tx: PublicationTransaction) => T | Promise<T>,
    requireExisting = false,
  ) {
    return db.transaction(async (tx) => {
      const [row] = await tx
        .select({ version: units.version, working: units.working })
        .from(units)
        .where(scope(id))
        .for("update");
      if (!row && requireExisting)
        throw new PublicationError("Innehållet saknas.", 404);
      if (row?.version !== expected)
        throw new PublicationError(
          "Innehållet har ändrats. Läs in den senaste versionen innan du sparar igen.",
        );
      const working = await prepare(row.working, tx);
      // Reference validation locks immutable media for the whole draft transaction.
      await contract.validateReferences?.(working, tx);
      const [updated] = await tx
        .update(units)
        .set({ working, version: expected + 1, savedAt: new Date() })
        .where(scope(id))
        .returning();
      return decode(updated);
    });
  }
  const store = {
    async import(
      id: string,
      content: T,
      published: boolean,
      paths: string[],
      hidden = false,
    ) {
      const value = contract.parse(content);
      await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(units)
          .values({
            id,
            kind,
            hidden,
            working: value,
            current: published ? value : null,
            paths,
            publishedAt: published ? new Date() : null,
          })
          .onConflictDoNothing()
          .returning({ id: units.id });
        if (created) await contract.validateReferences?.(value, tx);
      });
    },
    async publishedList() {
      return (
        await db
          .select({ current: units.current })
          .from(units)
          .where(
            and(
              eq(units.kind, kind),
              eq(units.hidden, false),
              isNotNull(units.current),
            ),
          )
      ).map((row) => contract.parse(row.current));
    },
    async list() {
      return (await db.select().from(units).where(eq(units.kind, kind))).map(
        decode,
      );
    },
    async visibility(id: string, expected: number, hidden: boolean) {
      const [row] = await db
        .update(units)
        .set({ hidden, version: expected + 1, refreshRevision: expected + 1 })
        .where(
          and(scope(id), eq(units.version, expected), isNotNull(units.current)),
        )
        .returning();
      if (!row)
        throw new PublicationError(
          "Innehållet har ändrats. Läs in den senaste versionen.",
        );
      if (!row.current)
        throw new PublicationError("Innehållet är inte publicerat.", 422);
      return decode(row);
    },
    /** Deletes a unit, returning the published version it had. */
    async remove(id: string, expected: number) {
      const [row] = await db
        .delete(units)
        .where(and(scope(id), eq(units.version, expected)))
        .returning();
      if (!row)
        throw new PublicationError(
          "Innehållet har ändrats. Läs in den senaste versionen.",
        );
      return row.current === null ? null : contract.parse(row.current);
    },
    async read(id: string) {
      return decode((await db.select().from(units).where(scope(id)))[0]);
    },
    async published(id: string) {
      const [row] = await db
        .select({ current: units.current, hidden: units.hidden })
        .from(units)
        .where(scope(id));
      return row?.current == null || row.hidden
        ? null
        : contract.parse(row.current);
    },
    async save(id: string, expected: number, input: unknown) {
      const working = contract.parse(input);
      return writeDraft(id, expected, () => working);
    },
    async savePrepared(
      id: string,
      expected: number,
      prepare: (previous: T, tx: PublicationTransaction) => Promise<T>,
    ) {
      return writeDraft(
        id,
        expected,
        async (previous, tx) =>
          contract.parse(await prepare(contract.parse(previous), tx)),
        true,
      );
    },
    async publish(id: string, expected: number, show = false) {
      return activate(id, expected, show);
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
  async function activate(id: string, expected: number, show: boolean) {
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
      const value = row.working;
      const parsed = contract.parse(value);
      contract.validatePublication?.(parsed);
      await contract.validateReferences?.(parsed, tx);
      const [updated] = await tx
        .update(units)
        .set({
          current: parsed,
          ...(show ? { hidden: false } : {}),
          previous: null,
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
