"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import type { ownerAbout } from "@/lib/about/server";
import { aboutAction, reloadAbout } from "./actions";

type State = Awaited<ReturnType<typeof ownerAbout>>;

export function AboutEditor({ initial }: { initial: State }) {
  const publication = usePublicationRecovery(initial, reloadAbout);
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);

  function act(operation: "save" | "publish" | "refresh") {
    if (writesPaused) return;
    setMessage("");
    setError("");
    start(async () => {
      try {
        const result = await aboutAction(
          operation,
          state.version,
          operation === "save" ? draft : undefined,
        );
        if ("error" in result) {
          setError(result.error);
          return;
        }
        if (result.refreshStatus === "unknown") {
          publication.requireReload(result.message);
          return;
        }
        publication.acceptState(result.state, operation === "save");
        setMessage(result.message);
        router.refresh();
      } catch {
        setError("Kunde inte spara. Läs in senaste versionen och försök igen.");
      }
    });
  }

  return (
    <section className="admin-panel">
      <div className="faq-panel-top">
        <Link href="/admin/">← Administration</Link>
        <div className="faq-status-tags" aria-live="polite">
          <span className={dirty ? "faq-tag-warning" : "faq-tag-success"}>
            {dirty ? "Osparade ändringar" : "Utkast sparat"}
          </span>
          <span
            className={
              state.current && !unpublished
                ? "faq-tag-success"
                : "faq-tag-warning"
            }
          >
            {!state.current
              ? "Inte publicerad"
              : unpublished
                ? "Opublicerade ändringar"
                : "Publicerad"}
          </span>
        </div>
      </div>
      <h1>Om Chalmers Sångkör</h1>
      <p className="admin-help">
        Texten visas på körens presentationssida. Lämna en tom rad mellan
        stycken.
      </p>
      {recovery?.kind !== "reload" && state.refreshPending && (
        <p role="status">Uppdatering av publika sidor väntar.</p>
      )}
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          act("save");
        }}
      >
        <fieldset disabled={pending}>
          <div>
            <label htmlFor="about-body">Om kören</label>
            <textarea
              id="about-body"
              required
              maxLength={20000}
              rows={14}
              value={draft.body}
              onChange={(event) =>
                setDraft({ ...draft, body: event.target.value })
              }
            />
          </div>
        </fieldset>
        <PublicationRecovery {...publication} />
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={writesPaused}>
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href="/admin/about/preview/"
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </Link>
          <button
            type="button"
            className="admin-button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => act("publish")}
          >
            Publicera
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              type="button"
              className="admin-button"
              disabled={writesPaused}
              onClick={() => act("refresh")}
            >
              Försök uppdatera igen
            </button>
          )}
        </div>
        <p className="admin-help">
          Förhandsvisningen visar det sparade utkastet.
        </p>
      </form>
    </section>
  );
}
