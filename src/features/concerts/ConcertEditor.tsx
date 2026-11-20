"use client";

import { useState } from "react";
import type { LibraryImage } from "@/features/media/contract";
import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/components/admin/PublicationEditor";
import { useRouter } from "next/navigation";
import type {
  ownerConcert,
  ConcertOperation,
} from "@/features/concerts/server";
import { concertAction } from "./actions";
import { ConcertDetails } from "./ConcertDetails";
import { ConcertPerformances } from "./ConcertPerformances";
import { ConcertTickets } from "./ConcertTickets";

type State = Awaited<ReturnType<typeof ownerConcert>>;

export function ConcertEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const publication = usePublicationRecovery(
    initial,
    `/api/admin/concerts/?id=${encodeURIComponent(initial.id)}`,
  );
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
  const sectionsDisabled = pending && recovery?.kind === "reload";
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);
  const visibilityAction = !state.current || state.hidden ? "show" : "hide";
  let publicationLabel = "Publicerad";
  if (!state.current) publicationLabel = "Inte publicerad";
  else if (state.hidden) publicationLabel = "Dold";
  else if (unpublished) publicationLabel = "Opublicerade ändringar";

  function runConcertAction(operation: ConcertOperation) {
    if (writesPaused) return;
    setError("");
    setMessage("");
    start(async () => {
      try {
        const result = await concertAction({
          operation,
          expected: state.version,
          content: operation === "save" ? draft : undefined,
          id: state.id,
        });
        if ("error" in result) {
          setError(result.error);
          return;
        }
        if (result.refreshStatus === "unknown") {
          publication.requireReload(result.message);
          return;
        }
        publication.acceptState(result.state, operation === "save");
        setMessage(
          operation === "publish" && !result.state.refreshPending
            ? ""
            : result.message,
        );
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
      <div className="faq-panel-top">
        <AdminLink href="/admin/concerts/">← Alla konserter</AdminLink>
        <div className="faq-status-tags" aria-live="polite">
          <span className={dirty ? "faq-tag-warning" : "faq-tag-success"}>
            {dirty ? "Osparade ändringar" : "Utkast sparat"}
          </span>
          <span
            className={
              state.current && !state.hidden && !unpublished
                ? "faq-tag-success"
                : "faq-tag-warning"
            }
          >
            {publicationLabel}
          </span>
        </div>
      </div>
      <h1>Redigera konsert</h1>
      <p className="admin-help">
        Spara och förhandsvisa konsertens utkast med text, föreställningar och
        priser.
      </p>
      {recovery?.kind !== "reload" && state.refreshPending && (
        <p role="status">
          Publiceringen är sparad. Uppdatering av publika sidor väntar.
        </p>
      )}
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          runConcertAction("save");
        }}
      >
        <ConcertDetails
          draft={draft}
          setDraft={setDraft}
          disabled={sectionsDisabled}
          images={images}
        />
        <ConcertPerformances
          draft={draft}
          setDraft={setDraft}
          disabled={sectionsDisabled}
          pending={pending}
        />
        <ConcertTickets
          draft={draft}
          setDraft={setDraft}
          disabled={sectionsDisabled}
          pending={pending}
        />
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error}{" "}
            <a href={`/admin/concerts/?id=${encodeURIComponent(state.id)}`}>
              Läs in senaste versionen
            </a>
          </p>
        )}
        {message && message !== "Utkast sparat." && (
          <p role="status">{message}</p>
        )}
        <div className="editor-actions">
          <button
            className="admin-button"
            disabled={writesPaused || !dirty}
            type="submit"
          >
            Spara utkast
          </button>
          <AdminLink
            className="admin-button admin-secondary"
            href={`/admin/concerts/preview/?id=${encodeURIComponent(state.id)}`}
            prefetch={false}
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </AdminLink>
          <button
            className="admin-button"
            type="button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => runConcertAction("publish")}
          >
            Publicera
          </button>
          <button
            className="admin-button admin-secondary"
            type="button"
            disabled={
              writesPaused || state.refreshPending || (!state.current && dirty)
            }
            onClick={() => runConcertAction(visibilityAction)}
          >
            {visibilityAction === "show"
              ? "Visa på webbplatsen"
              : "Dölj från webbplatsen"}
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              className="admin-button"
              type="button"
              disabled={writesPaused}
              onClick={() => runConcertAction("refresh")}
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
        <AdminLink href={`/konserter/${state.current.slug}/`}>
          Visa publicerad konsert →
        </AdminLink>
      )}
    </section>
  );
}
