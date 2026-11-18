"use client";
import { useState } from "react";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import { useRouter } from "next/navigation";
import type { ownerBanner } from "@/lib/banner/server";
import { TemporaryBanner } from "@/components/TemporaryBanner";
import { bannerAction, reloadBanner } from "./actions";
type State = Awaited<ReturnType<typeof ownerBanner>>;
export function BannerEditor({ initial }: { initial: State }) {
  const publication = usePublicationRecovery(initial, reloadBanner);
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
        const result = await bannerAction(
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
        setError(
          "Svaret kunde inte hämtas. Läs in senaste versionen innan du försöker igen.",
        );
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
      <h1>Tillfällig banner</h1>
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          act("save");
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
          onClick={() => act("publish")}
        >
          Publicera
        </button>
        {recovery?.kind !== "reload" && state.refreshPending && (
          <button
            className="admin-button admin-secondary"
            type="button"
            disabled={writesPaused}
            onClick={() => act("refresh")}
          >
            Försök uppdatera webbplatsen igen
          </button>
        )}
      </form>
    </section>
  );
}
