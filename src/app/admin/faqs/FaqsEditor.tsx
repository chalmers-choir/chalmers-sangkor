"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ownerFaqs } from "@/lib/faqs/server";
import { rehearsalFaqId } from "@/lib/faqs/contract";
import { faqsAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerFaqs>>;
export function FaqsEditor({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.working);
  const [openIds, setOpenIds] = useState<string[]>([]);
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
        const result = await faqsAction(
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
  function move(index: number, offset: number) {
    const next = [...draft];
    const other = index + offset;
    [next[index], next[other]] = [next[other], next[index]];
    setDraft(next);
  }
  return (
    <section className="admin-panel">
      <Link href="/admin/">← Administration</Link>
      <h1>Redigera vanliga frågor</h1>
      <p className="admin-help">
        Frågorna publiceras tillsammans. Ordna dem med knapparna och spara före
        förhandsvisning.
      </p>
      <div className="publication-status" aria-live="polite">
        <p>
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {unpublished
            ? "Opublicerade ändringar"
            : "Utkastet motsvarar publiceringen"}
        </p>
        <p>{state.current ? "Publicerad" : "Inte publicerad"}</p>
        {state.refreshPending && <p>Uppdatering av publika sidor väntar.</p>}
      </div>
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
        <button
          className="admin-button admin-secondary"
          type="button"
          disabled={pending || draft.length >= 100}
          onClick={() => {
            const id = crypto.randomUUID();
            setDraft([...draft, { id, question: "", answer: "" }]);
            setOpenIds((ids) => [...ids, id]);
          }}
        >
          Lägg till fråga
        </button>
        {error && (
          <p role="alert">
            {error} <a href="/admin/faqs/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending} type="submit">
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
          utkastet.
        </p>
      </form>
      <Link href="/sok-till-koren/">Visa publicerade frågor →</Link>
    </section>
  );
}
