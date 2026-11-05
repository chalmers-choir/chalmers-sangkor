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
  function act(operation: "save" | "publish" | "refresh") {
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
      <div className="faq-panel-top">
        <Link href="/admin/" prefetch={false}>
          ← Administration
        </Link>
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
      <h1>Redigera rekrytering</h1>
      <p className="admin-help">
        En gemensam ansökningsomgång för Kammarkören, Manskören och Damkören.
        Informationen visas på startsidan och sidan Sök till kören.
      </p>
      {state.refreshPending && (
        <p role="status">Uppdatering av publika sidor väntar.</p>
      )}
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
          {(
            [
              ["applicationText", "Information när ansökan är öppen", "text"],
              ["applicationUrl", "Ansökningslänk (https)", "url"],
              ["interestText", "Information när ansökan är stängd", "text"],
              ["interestUrl", "Länk till intresseformulär (https)", "url"],
            ] as const
          ).map(([key, label, type]) => (
            <div key={key}>
              <label htmlFor={key}>{label}</label>
              {type === "text" ? (
                <textarea
                  id={key}
                  rows={5}
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              ) : (
                <input
                  id={key}
                  type="url"
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              )}
            </div>
          ))}
          <p className="admin-help">
            Text och länk för vald status krävs vid publicering.
          </p>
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
          Förhandsvisningen visar det sparade utkastet. Redan öppna besökarsidor
          kan behöva laddas om.
        </p>
      </form>
      <Link href="/sok-till-koren/">Visa publicerad rekrytering →</Link>
    </section>
  );
}
