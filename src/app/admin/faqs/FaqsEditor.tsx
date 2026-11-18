"use client";
import { useState } from "react";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ownerFaqs } from "@/lib/faqs/server";
import { rehearsalFaqId } from "@/lib/faqs/contract";
import { faqsAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerFaqs>>;
export function FaqsEditor({ initial }: { initial: State }) {
  const publication = usePublicationRecovery(initial, "/api/admin/faqs/");
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
  const [openIds, setOpenIds] = useState<string[]>([]);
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
        const result = await faqsAction(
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
  function move(index: number, offset: number) {
    const next = [...draft];
    const other = index + offset;
    [next[index], next[other]] = [next[other], next[index]];
    setDraft(next);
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
      <h1>Redigera vanliga frågor</h1>
      {recovery?.kind !== "reload" && state.refreshPending && (
        <p role="status">Uppdatering av publika sidor väntar.</p>
      )}
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          act("save");
        }}
      >
        {draft.map((faq, index) => (
          <div className="faq-editor-card" key={faq.id}>
            <div className="faq-editor-header">
              <button
                className="faq-editor-toggle"
                type="button"
                aria-expanded={openIds.includes(faq.id)}
                aria-controls={`faq-fields-${faq.id}`}
                onClick={() =>
                  setOpenIds((ids) =>
                    ids.includes(faq.id)
                      ? ids.filter((id) => id !== faq.id)
                      : [...ids, faq.id],
                  )
                }
              >
                <span>{faq.question || "Ny fråga"}</span>
                <ChevronDown aria-hidden="true" />
              </button>
              <div className="faq-card-actions">
                <button
                  type="button"
                  disabled={pending || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Flytta fråga ${index + 1} uppåt`}
                >
                  <ArrowUp aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={pending || index === draft.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Flytta fråga ${index + 1} nedåt`}
                >
                  <ArrowDown aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setDraft(draft.filter((f) => f.id !== faq.id))}
                  className="faq-delete"
                  aria-label={`Ta bort fråga ${index + 1}`}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </div>
            <fieldset
              id={`faq-fields-${faq.id}`}
              disabled={pending}
              hidden={!openIds.includes(faq.id)}
              onInvalid={(event) => {
                event.currentTarget.hidden = false;
                setOpenIds((ids) =>
                  ids.includes(faq.id) ? ids : [...ids, faq.id],
                );
              }}
            >
              <label htmlFor={`question-${faq.id}`}>Fråga</label>
              <input
                id={`question-${faq.id}`}
                required
                maxLength={500}
                value={faq.question}
                onChange={(e) =>
                  setDraft(
                    draft.map((f) =>
                      f.id === faq.id ? { ...f, question: e.target.value } : f,
                    ),
                  )
                }
              />
              {faq.id === rehearsalFaqId ? (
                <>
                  <label htmlFor={`answer-${faq.id}`}>
                    Inledning till svaret (valfritt)
                  </label>
                  <textarea
                    id={`answer-${faq.id}`}
                    maxLength={5000}
                    value={faq.answer}
                    onChange={(e) =>
                      setDraft(
                        draft.map((f) =>
                          f.id === faq.id
                            ? { ...f, answer: e.target.value }
                            : f,
                        ),
                      )
                    }
                  />
                  <p>
                    Efter inledningen visas körernas publicerade
                    repetitionstider. De uppdateras när en kör publiceras.{" "}
                    <Link href="/admin/choirs/">Redigera körer →</Link>
                  </p>
                </>
              ) : (
                <>
                  <label htmlFor={`answer-${faq.id}`}>Svar</label>
                  <textarea
                    id={`answer-${faq.id}`}
                    required
                    maxLength={5000}
                    value={faq.answer}
                    onChange={(e) =>
                      setDraft(
                        draft.map((f) =>
                          f.id === faq.id
                            ? { ...f, answer: e.target.value }
                            : f,
                        ),
                      )
                    }
                  />
                </>
              )}
            </fieldset>
          </div>
        ))}
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error} <a href="/admin/faqs/">Läs in senaste versionen</a>
          </p>
        )}
        {message && message !== "Utkast sparat." && (
          <p role="status">{message}</p>
        )}
        <div className="editor-actions faq-bottom-actions">
          <button
            className="faq-add"
            type="button"
            aria-label="Lägg till fråga"
            title="Lägg till fråga"
            disabled={pending || draft.length >= 100}
            onClick={() => {
              const id = crypto.randomUUID();
              setDraft([...draft, { id, question: "", answer: "" }]);
              setOpenIds((ids) => [...ids, id]);
            }}
          >
            <Plus aria-hidden="true" />
          </button>
          <button
            className="admin-button"
            disabled={writesPaused || !dirty}
            type="submit"
          >
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href="/admin/faqs/preview/"
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </Link>
          <button
            className="admin-button"
            type="button"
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
              disabled={writesPaused}
              onClick={() => act("refresh")}
            >
              Försök uppdatera publika sidor igen
            </button>
          )}
        </div>
      </form>
      <Link href="/sok-till-koren/">Visa publicerade frågor →</Link>
    </section>
  );
}
