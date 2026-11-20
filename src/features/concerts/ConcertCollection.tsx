"use client";

import { AdminLink } from "@/components/admin/AdminLink";
import { Dialog } from "@base-ui/react/dialog";
import { Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ownerConcerts } from "@/features/concerts/server";
import { stockholmInput } from "@/features/concerts/time";
import { concertAction } from "./actions";

export function ConcertCollection({
  initial,
}: {
  initial: Awaited<ReturnType<typeof ownerConcerts>>;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const groups = new Map<string, typeof initial>();
  for (const state of initial) {
    const date = state.working.performances[0]?.date;
    const year = date ? stockholmInput(date).slice(0, 4) : "Utan datum";
    groups.set(year, [...(groups.get(year) ?? []), state]);
  }
  const years = [...groups.keys()].sort((a, b) =>
    a === "Utan datum" ? 1 : b === "Utan datum" ? -1 : b.localeCompare(a),
  );
  return (
    <section className="admin-panel">
      <AdminLink href="/admin/">← Administration</AdminLink>
      <div className="concert-overview-heading">
        <h1>Konserter</h1>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="faq-add" aria-label="Skapa konsert">
            <Plus aria-hidden="true" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="concert-dialog-backdrop" />
            <Dialog.Popup className="concert-dialog">
              <div className="concert-dialog-heading">
                <Dialog.Title>Skapa konsert</Dialog.Title>
                <Dialog.Close
                  className="concert-dialog-close"
                  aria-label="Stäng"
                >
                  <X aria-hidden="true" />
                </Dialog.Close>
              </div>
              <form
                className="admin-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  setError("");
                  start(async () => {
                    try {
                      const result = await concertAction({
                        operation: "create",
                        expected: 0,
                        content: { title },
                      });
                      if ("error" in result) setError(result.error);
                      else if (result.refreshStatus === "unknown")
                        setError(result.message);
                      else
                        router.push(
                          `/admin/concerts/?id=${encodeURIComponent(result.state.id)}`,
                        );
                    } catch {
                      setError("Konserten kunde inte skapas. Försök igen.");
                    }
                  });
                }}
              >
                <div>
                  <label htmlFor="new-concert">Konsertens namn</label>
                  <input
                    id="new-concert"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    maxLength={200}
                  />
                </div>
                {error && <p role="alert">{error}</p>}
                <button className="admin-button" disabled={pending}>
                  Skapa konsert
                </button>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <div className="concert-year-groups">
        {years.map((year) => (
          <section key={year} aria-label={year}>
            <h2>{year}</h2>
            <ul className="concert-admin-list">
              {groups.get(year)!.map((state) => {
                const dates = [
                  ...new Set(
                    state.working.performances.map(({ date }) =>
                      new Intl.DateTimeFormat("sv-SE", {
                        timeZone: "Europe/Stockholm",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      }).format(new Date(date)),
                    ),
                  ),
                ];
                const status = !state.current
                  ? "Utkast"
                  : state.hidden
                    ? "Dold"
                    : "Publicerad";
                return (
                  <li key={state.id} className="concert-admin-card">
                    {state.working.performingChoirs.length > 0 && (
                      <div
                        className="concert-choir-stripes"
                        aria-label={`Medverkande körer: ${state.working.performingChoirs.map((choir) => choir.toUpperCase()).join(", ")}`}
                      >
                        {state.working.performingChoirs.map((choir) => (
                          <span
                            key={choir}
                            className={`concert-stripe-${choir}`}
                          />
                        ))}
                      </div>
                    )}
                    <div className="concert-card-copy">
                      <h3>{state.working.title || "Namnlös konsert"}</h3>
                      <p>{dates.length ? dates.join(" · ") : "Datum saknas"}</p>
                    </div>
                    <span
                      className={`concert-status ${status === "Publicerad" ? "faq-tag-success" : "faq-tag-warning"}`}
                    >
                      {status}
                    </span>
                    <AdminLink
                      href={`/admin/concerts/?id=${encodeURIComponent(state.id)}`}
                      aria-label={`Redigera ${state.working.title || "konsert"}`}
                    >
                      Redigera
                    </AdminLink>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {!initial.length && <p>Inga konserter ännu.</p>}
    </section>
  );
}
