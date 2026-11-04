"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ownerRecruitment } from "@/lib/recruitment/server";
import { recruitmentAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerRecruitment>>;
export function RecruitmentEditor({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.working);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);
  function act(operation: "save" | "publish" | "restore" | "refresh") {
    setMessage("");
    setError("");
    start(async () => {
      try {
        const result = await recruitmentAction(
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
      <Link href="/admin/" prefetch={false}>
        ← Administration
      </Link>
      <h1>Redigera rekrytering</h1>
      <p className="admin-help">
        En gemensam ansökningsomgång för Kammarkören, Manskören och Damkören.
        Informationen visas på startsidan och sidan Sök till kören.
      </p>
      <div className="publication-status" aria-live="polite">
        <p>
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {unpublished
            ? "Opublicerade ändringar"
            : "Utkastet motsvarar publiceringen"}
        </p>
        <p>{state.current ? "Publicerad" : "Inte publicerad"}</p>
        {state.refreshPending && (
          <p>Publiceringen är sparad. Uppdatering av publika sidor väntar.</p>
        )}
      </div>
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          act("save");
        }}
      >
        <fieldset disabled={pending}>
          <legend>Ansökningsomgång</legend>
          <div>
            <label htmlFor="semester">Period eller termin</label>
            <input
              id="semester"
              required
              value={draft.semester}
              onChange={(e) => setDraft({ ...draft, semester: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="status">Ansökningens status</label>
            <select
              id="status"
              value={draft.status}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  status: e.target.value as "open" | "closed",
                })
              }
            >
              <option value="open">Öppen</option>
              <option value="closed">Stängd</option>
            </select>
          </div>
          <div>
            <label htmlFor="title">Rubrik</label>
            <input
              id="title"
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="description">
              Information om ansökan och nästa omgång
            </label>
            <textarea
              id="description"
              required
              rows={5}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </div>
          <div>
            <label htmlFor="applicationUrl">
              Extern ansökningslänk (https, krävs när ansökan är öppen)
            </label>
            <input
              id="applicationUrl"
              type="url"
              value={draft.applicationUrl}
              onChange={(e) =>
                setDraft({ ...draft, applicationUrl: e.target.value })
              }
            />
          </div>
        </fieldset>
        {error && (
          <p role="alert">
            {error} <a href="/admin/recruitment/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending} type="submit">
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href="/admin/recruitment/preview/"
            prefetch={false}
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </Link>
          <button
            className="admin-button"
            type="button"
            disabled={pending || dirty || !unpublished || state.refreshPending}
            onClick={() => act("publish")}
          >
            Publicera
          </button>
          <button
            className="admin-button admin-secondary"
            type="button"
            disabled={
              pending || dirty || !state.previous || state.refreshPending
            }
            onClick={() => act("restore")}
          >
            Återställ föregående publicering
          </button>
          {state.refreshPending && (
            <button
              className="admin-button"
              type="button"
              disabled={pending}
              onClick={() => act("refresh")}
            >
              Försök uppdatera publika sidor igen
            </button>
          )}
        </div>
        <p className="admin-help">
          Förhandsvisningen visar det sparade utkastet. Återställning behåller
          utkastet. Redan öppna besökarsidor kan behöva laddas om.
        </p>
      </form>
      <Link href="/sok-till-koren/">Visa publicerad rekrytering →</Link>
    </section>
  );
}
