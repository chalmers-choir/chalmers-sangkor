import "server-only";

import { z } from "zod";

import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { log } from "@/lib/log";

import { invalidatePublication } from "./invalidate";
import { settlePublication, type RefreshOutcome } from "./recovery";
import {
  PublicationError,
  publicationStore,
  type PublicationContract,
  type PublicationState,
  type PublicationTransaction,
} from "./store";

export const publicationRequestSchema = z.object({
  operation: z.enum(["save", "publish", "refresh"]),
  expected: z.number().int().positive(),
  content: z.unknown().optional(),
});

export type PublicationRequest = z.input<typeof publicationRequestSchema>;

/** What an editor receives after a save, publish or refresh. */
export type PublicationResult<State> =
  | { refreshStatus: "unknown"; message: string }
  | { refreshStatus?: "clear" | "pending"; state: State; message: string };

/** Parses an editor request, rejecting unknown operations and versions. */
export function parseRequest<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) throw new PublicationError("Ogiltig åtgärd.", 422);
  return result.data;
}

/** Turns the outcome of a publish or refresh into the editor's response. */
export function describeRefresh<State>(
  outcome: RefreshOutcome<State>,
  changed: boolean,
  saved = "Publiceringen är sparad.",
): PublicationResult<State> {
  const prefix = changed ? `${saved} ` : "";

  if (outcome.refreshStatus === "unknown") {
    return {
      refreshStatus: "unknown",
      message: `${prefix}Status för uppdatering av publika sidor är okänd.`,
    };
  }

  if (outcome.refreshStatus === "pending") {
    return {
      refreshStatus: "pending",
      state: outcome.state,
      message: `${prefix}Uppdateringen av publika sidor väntar. Försök uppdatera igen.`,
    };
  }

  return {
    refreshStatus: "clear",
    state: outcome.state,
    message: `${prefix}Redan öppna sidor kan behöva laddas om.`,
  };
}

type EditorOptions<T> = {
  kind: string;
  contract: PublicationContract<T>;
  /** Fills server-owned fields, such as image credits, before a draft is saved. */
  prepareDraft?: (
    draft: T,
    previous: T,
    tx: PublicationTransaction,
    id: string,
  ) => Promise<T>;
  /** Clears cached public pages after a publish. Defaults to the unit's stored paths. */
  invalidate?: (paths: string[], id: string) => Promise<void>;
};

/**
 * Owner reads and save/publish/refresh for one kind of publication unit.
 * Every call checks the owner session itself.
 */
export function publicationEditor<T>(options: EditorOptions<T>) {
  const { kind, contract, prepareDraft } = options;
  const invalidate =
    options.invalidate ?? ((paths) => invalidatePublication(paths));

  function store() {
    return publicationStore(serverDatabase(), kind, contract);
  }

  async function readForOwner(headers: Headers, id: string) {
    await requireWebsiteOwner(headers);
    return store().read(id);
  }

  async function save(id: string, expected: number, content: unknown) {
    const publication = store();

    if (!prepareDraft) return publication.save(id, expected, content);

    const draft = contract.parse(content);
    return publication.savePrepared(id, expected, (previous, tx) =>
      prepareDraft(draft, previous, tx, id),
    );
  }

  async function mutate(
    headers: Headers,
    id: string,
    input: unknown,
  ): Promise<PublicationResult<PublicationState<T>>> {
    const { actorId } = await requireWebsiteOwner(headers);
    const { operation, expected, content } = parseRequest(
      publicationRequestSchema,
      input,
    );

    if (operation === "save") {
      const state = await save(id, expected, content);
      log.info("content.saved", { kind, contentId: id, actorId });
      return { state, message: "Utkast sparat." };
    }

    const publication = store();
    const publish =
      operation === "publish"
        ? async () => {
            await publication.publish(id, expected);
            log.info("content.published", { kind, contentId: id, actorId });
          }
        : undefined;
    const outcome = await settlePublication(
      publication,
      id,
      (paths) => invalidate(paths, id),
      publish,
    );

    return describeRefresh(outcome, operation === "publish");
  }

  return { store, readForOwner, mutate };
}
