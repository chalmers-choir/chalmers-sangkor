"use client";

import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import type { ownerAbout } from "@/features/about/server";
import { aboutAction, reloadAbout } from "./actions";

type State = Awaited<ReturnType<typeof ownerAbout>>;

export function AboutEditor({ initial }: { initial: State }) {
  const publication = usePublicationEditor(initial, reloadAbout, aboutAction);
  const {
    state,
    draft,
    setDraft,
    recovery,
    pending,
    writesPaused,
    dirty,
    unpublished,
    message,
    error,
    runPublicationAction,
  } = publication;

  return (
    <section className="admin-panel">
      <div className="faq-panel-top">
        <AdminLink href="/admin/">← Administration</AdminLink>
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
          runPublicationAction("save");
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
          <AdminLink
            className="admin-button admin-secondary"
            href="/admin/about/preview/"
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </AdminLink>
          <button
            type="button"
            className="admin-button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => runPublicationAction("publish")}
          >
            Publicera
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              type="button"
              className="admin-button"
              disabled={writesPaused}
              onClick={() => runPublicationAction("refresh")}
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
