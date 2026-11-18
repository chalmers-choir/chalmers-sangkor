"use client";

import { useState, useTransition } from "react";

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
      <div>
        <p role="alert">
          {recovery.message} Läs in senaste versionen för att fortsätta.
        </p>
        {recovery.failed && (
          <p role="alert">
            Det gick inte att läsa in senaste versionen. Dina ändringar finns
            kvar här.
          </p>
        )}
        <button
          className="admin-button admin-secondary"
          type="button"
          disabled={pending}
          onClick={reload}
        >
          Läs in senaste versionen
        </button>
      </div>
    );
  }
  return (
    <div>
      <p role="alert">
        Det sparade utkastet har ändrats. Om du behåller dina ändringar ersätter
        de det nyare utkastet nästa gång du sparar.
      </p>
      <div className="editor-actions">
        <button
          className="admin-button"
          type="button"
          onClick={() => resolveConflict(true)}
        >
          Behåll mina ändringar
        </button>
        <button
          className="admin-button admin-secondary"
          type="button"
          onClick={() => resolveConflict(false)}
        >
          Använd det sparade utkastet
        </button>
      </div>
    </div>
  );
}
