"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import type { ReactNode } from "react";

import { AdminLink } from "@/components/admin/AdminLink";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";

type Recovery =
  { kind: "reload"; message: string; failed?: boolean } | { kind: "conflict" };

export function usePublicationRecovery<State extends { working: unknown }>(
  initial: State,
  source: string | (() => Promise<State>),
) {
  const [editor, setEditor] = useState<{
    state: State;
    draft: State["working"];
    recovery: Recovery | null;
  }>({ state: initial, draft: initial.working, recovery: null });
  const [pending, start] = useTransition();

  function setDraft(draft: State["working"]) {
    setEditor((current) => ({ ...current, draft }));
  }

  function acceptState(state: State, saved: boolean) {
    setEditor((current) => ({
      ...current,
      state,
      draft: saved ? state.working : current.draft,
    }));
  }

  function requireReload(message: string) {
    setEditor((current) => ({
      ...current,
      recovery: { kind: "reload", message },
    }));
  }

  function reload() {
    if (editor.recovery?.kind !== "reload" || pending) return;
    const recovery = editor.recovery;
    start(async () => {
      try {
        const state =
          typeof source === "string" ? await readState(source) : await source();
        setEditor((current) => {
          const baseline = JSON.stringify(current.state.working);
          const local = JSON.stringify(current.draft);
          const saved = JSON.stringify(state.working);
          const hasEdits = local !== baseline;
          return {
            state,
            draft: hasEdits ? current.draft : state.working,
            recovery:
              hasEdits && saved !== baseline && saved !== local
                ? { kind: "conflict" }
                : null,
          };
        });
      } catch {
        setEditor((current) => ({
          ...current,
          recovery: { ...recovery, failed: true },
        }));
      }
    });
  }

  async function readState(endpoint: string): Promise<State> {
    const response = await fetch(endpoint, { cache: "no-store" });
    if (!response.ok) throw new Error("Publication reload failed.");
    return response.json();
  }

  function resolveConflict(keepEdits: boolean) {
    setEditor((current) => ({
      ...current,
      draft: keepEdits ? current.draft : current.state.working,
      recovery: null,
    }));
  }

  return {
    ...editor,
    setDraft,
    acceptState,
    requireReload,
    reload,
    resolveConflict,
    pending,
    start,
  };
}

type PublicationOperation = "save" | "publish" | "refresh";

type PublicationAction<State, Operation extends string> = (request: {
  operation: Operation;
  expected: number;
  content?: unknown;
}) => Promise<
  | { error: string }
  | { refreshStatus: "unknown"; message: string }
  | { refreshStatus?: "clear" | "pending"; message: string; state: State }
>;

/**
 * Draft state plus save/publish/refresh for one editor. Editors with more
 * operations, such as hiding a concert, pass their own operation names.
 */
export function usePublicationEditor<
  State extends { version: number; working: unknown; current: unknown },
  Operation extends string = PublicationOperation,
>(
  initial: State,
  source: string | (() => Promise<State>),
  action: PublicationAction<NoInfer<State>, Operation>,
  failureMessage = "Svaret kunde inte hämtas. Läs in senaste versionen innan du försöker igen.",
) {
  const publication = usePublicationRecovery(initial, source);
  const { state, draft, recovery, pending, start } = publication;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const writesPaused = pending || recovery !== null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);

  function runPublicationAction(operation: Operation) {
    if (writesPaused) return;
    setMessage("");
    setError("");
    start(async () => {
      try {
        const saving = operation === "save";
        const result = await action({
          operation,
          expected: state.version,
          content: saving ? draft : undefined,
        });
        if ("error" in result) {
          setError(result.error);
          return;
        }
        if (result.refreshStatus === "unknown") {
          publication.requireReload(result.message);
          return;
        }
        publication.acceptState(result.state, saving);
        posthog.capture("admin_publication_action_completed", { operation });
        setMessage(result.message);
        router.refresh();
      } catch {
        setError(failureMessage);
      }
    });
  }

  return {
    ...publication,
    writesPaused,
    dirty,
    unpublished,
    message,
    error,
    runPublicationAction,
  };
}

/** Asks the owner to reload, or to choose between their edits and a newer draft. */
export function PublicationRecovery({
  recovery,
  pending,
  reload,
  resolveConflict,
}: {
  recovery: Recovery | null;
  pending: boolean;
  reload: () => void;
  resolveConflict: (keepEdits: boolean) => void;
}) {
  if (!recovery) return null;

  if (recovery.kind === "reload") {
    return (
      <Alert>
        <AlertDescription className="space-y-3">
          <p>{recovery.message} Läs in senaste versionen för att fortsätta.</p>
          {recovery.failed && (
            <p>
              Det gick inte att läsa in senaste versionen. Dina ändringar finns
              kvar här.
            </p>
          )}
          <Button
            variant="outline"
            type="button"
            disabled={pending}
            onClick={reload}
          >
            Läs in senaste versionen
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert>
      <AlertDescription className="space-y-3">
        <p>
          Det sparade utkastet har ändrats. Om du behåller dina ändringar
          ersätter de det nyare utkastet nästa gång du sparar.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => resolveConflict(true)}>
            Behåll mina ändringar
          </Button>
          <Button
            variant="outline"
            type="button"
            onClick={() => resolveConflict(false)}
          >
            Använd det sparade utkastet
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

/** Shows whether the draft is saved and whether it is live. */
export function PublicationBadges({
  dirty,
  published,
  unpublished,
  hidden = false,
}: {
  dirty: boolean;
  published: boolean;
  unpublished: boolean;
  hidden?: boolean;
}) {
  let live = "Publicerad";
  if (!published) live = "Inte publicerad";
  else if (hidden) live = "Dold";
  else if (unpublished) live = "Opublicerade ändringar";

  return (
    <div className="flex flex-wrap gap-2" aria-live="polite">
      <Badge variant={dirty ? "outline" : "secondary"}>
        {dirty ? "Osparade ändringar" : "Utkast sparat"}
      </Badge>
      <Badge variant={live === "Publicerad" ? "secondary" : "outline"}>
        {live}
      </Badge>
    </div>
  );
}

/** Page frame for an admin screen: back link, title and optional badges. */
export function AdminPanel({
  title,
  description,
  badges,
  back = { href: "/admin/", label: "Administration" },
  children,
}: {
  title: string;
  description?: ReactNode;
  badges?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminLink
          href={back.href}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {back.label}
        </AdminLink>
        {badges}
      </div>
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </header>
      {children}
    </section>
  );
}

/** The parts of usePublicationEditor that the shared form reads. */
type Editor = {
  state: { current: unknown; refreshPending: boolean; hidden?: boolean };
  recovery: Recovery | null;
  pending: boolean;
  writesPaused: boolean;
  dirty: boolean;
  unpublished: boolean;
  message: string;
  error: string;
  reload: () => void;
  resolveConflict: (keepEdits: boolean) => void;
  runPublicationAction: (operation: PublicationOperation) => void;
};

/**
 * The shared editor screen: fields, messages and the save, preview and
 * publish actions. Each editor supplies only its fields.
 */
export function PublicationForm({
  title,
  description,
  editor,
  previewHref,
  publicLink,
  back,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  editor: Editor;
  back?: { href: string; label: string };
  previewHref?: string;
  publicLink?: { href: string; label: string };
  /** Extra buttons after Publicera. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const {
    state,
    recovery,
    pending,
    writesPaused,
    dirty,
    unpublished,
    message,
    error,
    runPublicationAction,
  } = editor;
  const refreshPending = recovery?.kind !== "reload" && state.refreshPending;

  return (
    <AdminPanel
      title={title}
      description={description}
      back={back}
      badges={
        <PublicationBadges
          dirty={dirty}
          published={state.current !== null}
          unpublished={unpublished}
          hidden={state.hidden}
        />
      }
    >
      {refreshPending && (
        <p role="status" className="text-sm text-muted-foreground">
          Uppdatering av publika sidor väntar.
        </p>
      )}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          runPublicationAction("save");
        }}
      >
        <fieldset disabled={pending} className="space-y-6">
          {children}
        </fieldset>

        <PublicationRecovery {...editor} />
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              <p>{error}</p>
            </AlertDescription>
          </Alert>
        )}
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}

        <div className="sticky bottom-0 -mx-4 flex flex-wrap gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <Button type="submit" disabled={writesPaused || !dirty}>
            Spara utkast
          </Button>
          {previewHref && (
            <AdminLink
              className={buttonVariants({ variant: "outline" })}
              href={previewHref}
              target="_blank"
            >
              Förhandsvisa sparat utkast
            </AdminLink>
          )}
          <Button
            type="button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => runPublicationAction("publish")}
          >
            Publicera
          </Button>
          {actions}
          {refreshPending && (
            <Button
              variant="outline"
              type="button"
              disabled={writesPaused}
              onClick={() => runPublicationAction("refresh")}
            >
              Försök uppdatera publika sidor igen
            </Button>
          )}
        </div>
      </form>

      {publicLink && (
        <AdminLink
          className="text-sm text-muted-foreground hover:text-foreground"
          href={publicLink.href}
        >
          {publicLink.label} →
        </AdminLink>
      )}
    </AdminPanel>
  );
}
