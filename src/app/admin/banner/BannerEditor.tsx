"use client";
import { useState, useTransition } from "react";
import Link from "@/app/admin/AdminLink";
import { useRouter } from "next/navigation";
import type { ownerBanner } from "@/lib/banner/server";
import { TemporaryBanner } from "@/components/TemporaryBanner";
import { bannerAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerBanner>>;
export function BannerEditor({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.working);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);
  function act(operation: "save" | "publish" | "refresh") {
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
        setState(result.state);
        if (operation === "save") setDraft(result.state.working);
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
      <Link href="/admin/">← Administration</Link>
      <h1>Tillfällig banner</h1>
      <p>
        Visa ett tillfälligt meddelande högst upp på webbplatsen. Spara utkastet
        och publicera för att ändringen ska visas.
      </p>
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          act("save");
        }}
      >
        <label>
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
          />{" "}
          Visa bannern
        </label>
        <label htmlFor="banner-text">Text</label>
        <input
          id="banner-text"
          maxLength={300}
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          required={draft.enabled}
        />
        <label htmlFor="banner-url">Länk (valfri)</label>
        <input
          id="banner-url"
          maxLength={2048}
          value={draft.url}
          onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          placeholder="/konserter/ eller https://..."
        />
        <label htmlFor="banner-color">Bakgrundsfärg</label>
        <input
          id="banner-color"
          type="color"
          value={draft.color}
          onChange={(e) => setDraft({ ...draft, color: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            checked={draft.scroll}
            onChange={(e) => setDraft({ ...draft, scroll: e.target.checked })}
          />{" "}
          Upprepa och rulla texten
        </label>
        {draft.text && (
          <>
            <p>Förhandsvisning</p>
            <TemporaryBanner banner={{ ...draft, enabled: true, url: "" }} />
          </>
        )}
        <p aria-live="polite">
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {!state.current
            ? "Inte publicerad"
            : unpublished
              ? "Opublicerade ändringar"
              : "Publicerad"}
        </p>
        {message && <p role="status">{message}</p>}
        {error && (
          <p role="alert">
            {error} <a href="/admin/banner/">Läs in senaste versionen</a>
          </p>
        )}
        <button className="admin-button" disabled={pending || !dirty}>
          Spara utkast
        </button>
        <button
          className="admin-button"
          type="button"
          disabled={pending || dirty || !unpublished}
          onClick={() => act("publish")}
        >
          Publicera
        </button>
        {state.refreshPending && (
          <button
            className="admin-button admin-secondary"
            type="button"
            disabled={pending}
            onClick={() => act("refresh")}
          >
            Försök uppdatera webbplatsen igen
          </button>
        )}
      </form>
    </section>
  );
}
