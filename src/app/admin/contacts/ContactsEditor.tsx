"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ownerContacts } from "@/lib/contacts/server";
import { contactsAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerContacts>>;
export function ContactsEditor({ initial }: { initial: State }) {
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
        const result = await contactsAction(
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
      <h1>Redigera kontakter</h1>
      <p className="admin-help">
        Kontakterna publiceras tillsammans på kontaktsidan. Bokningsknappen
        använder kontakten med ändamålet bokning, oavsett ordning eller visad
        rubrik.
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
        {draft.map((contact, index) => (
          <fieldset key={contact.purpose} disabled={pending}>
            <legend>
              Kontakt {index + 1} ·{" "}
              {contact.purpose === "booking" ? "Bokning" : "Konserter"}
            </legend>
            {(
              [
                ["role", "Visad rubrik"],
                ["name", "Namn"],
                ["title", "Roll"],
                ["email", "E-postadress"],
                ["phone", "Telefonnummer"],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`${key}-${contact.purpose}`}>{label}</label>
                <input
                  id={`${key}-${contact.purpose}`}
                  required
                  type={key === "email" ? "email" : "text"}
                  value={contact[key]}
                  onChange={(e) =>
                    setDraft(
                      draft.map((c, i) =>
                        i === index ? { ...c, [key]: e.target.value } : c,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="admin-button admin-secondary"
              onClick={() => setDraft([...draft].reverse())}
            >
              Flytta {index === 0 ? "ned" : "upp"}
            </button>
          </fieldset>
        ))}
        {error && (
          <p role="alert">
            {error} <a href="/admin/contacts/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending} type="submit">
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href="/admin/contacts/preview/"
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
      <Link href="/kontakta-oss/">Visa publicerade kontakter →</Link>
    </section>
  );
}
