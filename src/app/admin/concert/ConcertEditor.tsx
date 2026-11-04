"use client";
import { stockholmInput, stockholmDate } from "@/lib/concerts/time";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ConcertContent } from "@/lib/concerts/contract";
import type { ownerConcert, ConcertOperation } from "@/lib/concerts/server";
import { concertAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerConcert>>;
const groups: {
  title: string;
  fields: [keyof ConcertContent, string, boolean?][];
}[] = [
  {
    title: "Konsert",
    fields: [
      ["title", "Konsertens namn"],
      ["description", "Kort beskrivning", true],
      ["longDescription", "Lång beskrivning", true],
      ["paymentNote", "Betalningsinformation", true],
    ],
  },
  {
    title: "Plats och biljetter",
    fields: [
      ["venue", "Lokal"],
      ["address", "Adress"],
      ["ticketUrl", "Biljettlänk (https, valfri)"],
    ],
  },
];
export function ConcertEditor({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.working);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);
  function field<K extends keyof ConcertContent>(
    key: K,
    value: ConcertContent[K],
  ) {
    setDraft({ ...draft, [key]: value });
  }
  function act(operation: ConcertOperation) {
    setError("");
    setMessage("");
    start(async () => {
      try {
        const result = await concertAction(
          operation,
          state.version,
          operation === "save" ? draft : undefined,
          state.id,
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
          "Svaret kunde inte hämtas. Läs in senaste versionen innan du försöker ändra publiceringen igen.",
        );
      }
    });
  }
  return (
    <section className="admin-panel">
      <Link href="/admin/concert/" prefetch={false}>
        ← Alla konserter
      </Link>
      <h1>Redigera konsert</h1>
      <p className="admin-help">
        Konsertens adress är /konserter/{state.working.slug}/. Text,
        föreställningar och priser publiceras tillsammans.
      </p>
      <div className="publication-status" aria-live="polite">
        <p>
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {unpublished
            ? "Opublicerade ändringar"
            : "Utkastet motsvarar publiceringen"}
        </p>
        <p>
          {!state.current ? "Utkast" : state.hidden ? "Dold" : "Publicerad"}
          {state.publishedAt &&
            ` · ${new Date(state.publishedAt).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" })}`}
        </p>
        {state.refreshPending && (
          <p>Publiceringen är sparad. Uppdatering av publika sidor väntar.</p>
        )}
      </div>
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          act("save");
        }}
      >
        {groups.map((group) => (
          <fieldset key={group.title} disabled={pending}>
            <legend>{group.title}</legend>
            {group.fields.map(([key, label, multiline]) => (
              <div key={key}>
                <label htmlFor={key}>{label}</label>
                {multiline ? (
                  <textarea
                    id={key}
                    value={draft[key] as string}
                    onChange={(event) => field(key, event.target.value)}
                    rows={key === "longDescription" ? 10 : 4}
                  />
                ) : (
                  <input
                    id={key}
                    value={draft[key] as string}
                    onChange={(event) => field(key, event.target.value)}
                  />
                )}
              </div>
            ))}
          </fieldset>
        ))}
        <fieldset disabled={pending}>
          <legend>Föreställningar</legend>
          <p className="admin-help">
            Ange datum och klockslag i svensk tid. Antalet föreställningar visas
            automatiskt på webbplatsen.
          </p>
          {draft.performances.map((show, index) => (
            <div className="editor-row" key={index}>
              <div>
                <label htmlFor={`show-${index}`}>
                  Föreställning {index + 1}
                </label>
                <input
                  id={`show-${index}`}
                  type="datetime-local"
                  value={
                    Number.isFinite(Date.parse(show.date)) &&
                    /(?:Z|[+-]\d{2}:\d{2})$/.test(show.date)
                      ? stockholmInput(show.date)
                      : show.date
                  }
                  onChange={(event) =>
                    field(
                      "performances",
                      draft.performances.map((value, i) =>
                        i === index
                          ? { date: stockholmDate(event.target.value) }
                          : value,
                      ),
                    )
                  }
                />
              </div>
              <button
                className="admin-button admin-secondary"
                type="button"
                disabled={pending}
                onClick={() =>
                  field(
                    "performances",
                    draft.performances.filter((_, i) => i !== index),
                  )
                }
              >
                Ta bort föreställning {index + 1}
              </button>
            </div>
          ))}
          <button
            className="admin-button admin-secondary"
            type="button"
            onClick={() =>
              field("performances", [...draft.performances, { date: "" }])
            }
          >
            Lägg till föreställning
          </button>
        </fieldset>
        <fieldset disabled={pending}>
          <legend>Visade priser</legend>
          {draft.prices.map((price, index) => (
            <div className="editor-row" key={index}>
              <div>
                <label htmlFor={`price-label-${index}`}>
                  Priskategori {index + 1}
                </label>
                <input
                  id={`price-label-${index}`}
                  value={price.label}
                  onChange={(event) =>
                    field(
                      "prices",
                      draft.prices.map((value, i) =>
                        i === index
                          ? { ...value, label: event.target.value }
                          : value,
                      ),
                    )
                  }
                />
              </div>
              <div>
                <label htmlFor={`price-${index}`}>Pris {index + 1}</label>
                <input
                  id={`price-${index}`}
                  value={price.price}
                  onChange={(event) =>
                    field(
                      "prices",
                      draft.prices.map((value, i) =>
                        i === index
                          ? { ...value, price: event.target.value }
                          : value,
                      ),
                    )
                  }
                />
              </div>
              <button
                className="admin-button admin-secondary"
                type="button"
                disabled={pending}
                onClick={() =>
                  field(
                    "prices",
                    draft.prices.filter((_, i) => i !== index),
                  )
                }
              >
                Ta bort pris {index + 1}
              </button>
            </div>
          ))}
          <button
            className="admin-button admin-secondary"
            type="button"
            onClick={() =>
              field("prices", [...draft.prices, { label: "", price: "" }])
            }
          >
            Lägg till pris
          </button>
        </fieldset>
        {error && (
          <p role="alert">
            {error}{" "}
            <a href={`/admin/concert/?id=${encodeURIComponent(state.id)}`}>
              Läs in senaste versionen
            </a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending} type="submit">
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href={`/admin/concert/preview/?id=${encodeURIComponent(state.id)}`}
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
          {state.current && (
            <button
              className="admin-button admin-secondary"
              type="button"
              disabled={pending || state.refreshPending}
              onClick={() => act(state.hidden ? "show" : "hide")}
            >
              {state.hidden ? "Visa konsert" : "Dölj konsert"}
            </button>
          )}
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
          Förhandsvisning visar ditt sparade utkast. Dölj och visa ändrar bara
          synligheten och behåller publicerat innehåll och utkast. Redan öppna
          besökarsidor kan behöva navigeras till eller laddas om.
        </p>
      </form>
      {state.current && !state.hidden && (
        <Link href={`/konserter/${state.current.slug}/`}>
          Visa publicerad konsert →
        </Link>
      )}
    </section>
  );
}
