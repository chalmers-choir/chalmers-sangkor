"use client";

import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import type { ownerBanner } from "@/features/banner/server";
import { TemporaryBanner } from "@/features/banner/TemporaryBanner";
import { bannerAction, reloadBanner } from "./actions";

type State = Awaited<ReturnType<typeof ownerBanner>>;

export function BannerEditor({ initial }: { initial: State }) {
  const publication = usePublicationEditor(initial, reloadBanner, bannerAction);
  const {
    state,
    draft,
    setDraft,
    recovery,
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
      <h1>Tillfällig banner</h1>
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          runPublicationAction("save");
        }}
      >
        <label className="admin-switch">
          <input
            type="checkbox"
            role="switch"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
          />
          Visa bannern
        </label>
        <div>
          <label htmlFor="banner-text">Text</label>
          <input
            id="banner-text"
            maxLength={300}
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            required={draft.enabled}
          />
        </div>
        <div>
          <label htmlFor="banner-url">Länk (valfri)</label>
          <input
            id="banner-url"
            maxLength={2048}
            value={draft.url}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
            placeholder="/konserter/ eller https://..."
          />
        </div>
        <div>
          <label htmlFor="banner-color">Bakgrundsfärg</label>
          <input
            id="banner-color"
            type="color"
            className="admin-color-picker"
            value={draft.color}
            onChange={(e) => setDraft({ ...draft, color: e.target.value })}
          />
        </div>
        <label className="admin-switch">
          <input
            type="checkbox"
            role="switch"
            checked={draft.scroll}
            onChange={(e) => setDraft({ ...draft, scroll: e.target.checked })}
          />
          Upprepa och rulla texten
        </label>
        {draft.text && (
          <>
            <p>Förhandsvisning</p>
            <TemporaryBanner banner={{ ...draft, enabled: true, url: "" }} />
          </>
        )}
        {message && message !== "Utkast sparat." && (
          <p role="status">{message}</p>
        )}
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error} <a href="/admin/banner/">Läs in senaste versionen</a>
          </p>
        )}
        <button className="admin-button" disabled={writesPaused || !dirty}>
          Spara utkast
        </button>
        <button
          className="admin-button"
          type="button"
          disabled={writesPaused || dirty || !unpublished}
          onClick={() => runPublicationAction("publish")}
        >
          Publicera
        </button>
        {recovery?.kind !== "reload" && state.refreshPending && (
          <button
            className="admin-button admin-secondary"
            type="button"
            disabled={writesPaused}
            onClick={() => runPublicationAction("refresh")}
          >
            Försök uppdatera webbplatsen igen
          </button>
        )}
      </form>
    </section>
  );
}
