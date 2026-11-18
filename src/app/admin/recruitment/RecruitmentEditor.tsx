"use client";
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, X } from "lucide-react";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import { useRouter } from "next/navigation";
import type { ownerRecruitment } from "@/lib/recruitment/server";
import { recruitmentAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerRecruitment>>;
export function RecruitmentEditor({ initial }: { initial: State }) {
  const publication = usePublicationRecovery(
    initial,
    "/api/admin/recruitment/",
  );
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
  const [editing, setEditing] = useState(initial.working);
  const [dialog, setDialog] = useState<"semester" | "content" | null>(null);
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
        const result = await recruitmentAction(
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
      <h1>Redigera rekrytering</h1>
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
        <label className="admin-switch">
          <input
            type="checkbox"
            role="switch"
            checked={draft.status === "open"}
            disabled={pending}
            onChange={(event) =>
              setDraft({
                ...draft,
                status: event.target.checked ? "open" : "closed",
              })
            }
          />
          Ansökan är {draft.status === "open" ? "öppen" : "stängd"}
        </label>
        <section
          className="recruitment-admin-preview"
          aria-label="Förhandsvisning av rekrytering"
        >
          <div className="recruitment-preview-row">
            <span className="recruitment-preview-semester">
              {draft.semester}
            </span>
            <button
              type="button"
              className="concert-edit-trigger"
              disabled={pending}
              onClick={() => {
                setEditing(draft);
                setDialog("semester");
              }}
              aria-label="Redigera period eller termin"
            >
              <Pencil size={18} aria-hidden="true" /> Redigera period
            </button>
          </div>
          <h2>Nästa kapitel kan bli ditt.</h2>
          <p className="recruitment-status">
            <span aria-hidden="true" />
            Ansökan är {draft.status === "open" ? "öppen" : "stängd"}
          </p>
          <p>
            {draft.status === "open"
              ? draft.applicationText
              : draft.interestText}
          </p>
          {(draft.status === "open"
            ? draft.applicationUrl
            : draft.interestUrl) && (
            <span className="recruitment-preview-button">
              {draft.status === "open" ? "Ansök till kören" : "Anmäl intresse"}
            </span>
          )}
          <div>
            <button
              type="button"
              className="concert-edit-trigger recruitment-preview-edit"
              disabled={pending}
              onClick={() => {
                setEditing(draft);
                setDialog("content");
              }}
            >
              <Pencil size={18} aria-hidden="true" /> Redigera{" "}
              {draft.status === "open" ? "öppen" : "stängd"} ansökan
            </button>
          </div>
        </section>
        <Dialog.Root
          open={dialog !== null}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop className="concert-dialog-backdrop" />
            <Dialog.Popup className="concert-dialog concert-edit-dialog">
              <div className="concert-dialog-heading">
                <Dialog.Title>
                  {dialog === "semester"
                    ? "Redigera period eller termin"
                    : `Redigera ${draft.status === "open" ? "öppen" : "stängd"} ansökan`}
                </Dialog.Title>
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
                  event.stopPropagation();
                  setDraft(editing);
                  setDialog(null);
                }}
              >
                {dialog === "semester" ? (
                  <div>
                    <label htmlFor="semester">Period eller termin</label>
                    <input
                      id="semester"
                      required
                      value={editing.semester}
                      onChange={(event) =>
                        setEditing({ ...editing, semester: event.target.value })
                      }
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label htmlFor="recruitment-text">Information</label>
                      <textarea
                        id="recruitment-text"
                        rows={5}
                        value={
                          draft.status === "open"
                            ? editing.applicationText
                            : editing.interestText
                        }
                        onChange={(event) =>
                          setEditing({
                            ...editing,
                            [draft.status === "open"
                              ? "applicationText"
                              : "interestText"]: event.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label htmlFor="recruitment-url">
                        {draft.status === "open"
                          ? "Ansökningslänk (https)"
                          : "Länk till intresseformulär (https)"}
                      </label>
                      <input
                        id="recruitment-url"
                        type="url"
                        value={
                          draft.status === "open"
                            ? editing.applicationUrl
                            : editing.interestUrl
                        }
                        onChange={(event) =>
                          setEditing({
                            ...editing,
                            [draft.status === "open"
                              ? "applicationUrl"
                              : "interestUrl"]: event.target.value,
                          })
                        }
                      />
                    </div>
                    <p className="admin-help">
                      Text och länk för vald status krävs vid publicering.
                    </p>
                  </>
                )}
                <div className="editor-actions">
                  <button className="admin-button" type="submit">
                    Klar
                  </button>
                  <Dialog.Close className="admin-button admin-secondary">
                    Avbryt
                  </Dialog.Close>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error} <a href="/admin/recruitment/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button
            className="admin-button"
            disabled={writesPaused}
            type="submit"
          >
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
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => act("publish")}
          >
            Publicera
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              className="admin-button"
              type="button"
              disabled={writesPaused}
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
