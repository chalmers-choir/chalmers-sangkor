"use client";

import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import type { ownerChoir } from "@/features/choirs/server";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/features/media/contract";
import { choirAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerChoir>>;

export function ChoirEditor({
  id,
  name,
  initial,
  images,
}: {
  id: string;
  name: string;
  initial: State;
  images: LibraryImage[];
}) {
  const publication = usePublicationEditor(
    initial,
    `/api/admin/choirs/${encodeURIComponent(id)}/`,
    (request) => choirAction(id, request),
    "Kunde inte spara. Läs in senaste versionen och försök igen.",
  );
  const {
    state,
    draft,
    setDraft,
    recovery,
    pending,
    writesPaused,
    dirty,
    unpublished,
    message,
    error,
    runPublicationAction,
  } = publication;
  return (
    <section className="admin-panel">
      <div className="faq-panel-top">
        <AdminLink href="/admin/choirs/">← Körer</AdminLink>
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
      <h1>Redigera {name}</h1>
      <p className="admin-help">
        Den korta texten visas på översiktskort. Den längre texten visas på
        körens sida tillsammans med dirigentens presentation.
      </p>
      {recovery?.kind !== "reload" && state.refreshPending && (
        <p role="status">Uppdatering av publika sidor väntar.</p>
      )}
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          runPublicationAction("save");
        }}
      >
        <fieldset disabled={pending}>
          <div>
            <label htmlFor="description">
              Kort presentation · översiktskort
            </label>
            <textarea
              id="description"
              required
              maxLength={1000}
              rows={4}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </div>
          <div>
            <label htmlFor="longDescription">
              Om kören · fördjupad presentation
            </label>
            <textarea
              id="longDescription"
              maxLength={10000}
              rows={9}
              value={draft.longDescription}
              onChange={(e) =>
                setDraft({ ...draft, longDescription: e.target.value })
              }
              placeholder="Berätta mer om körens uttryck, verksamhet och gemenskap."
            />
          </div>
          <div>
            <label htmlFor="conductorName">Dirigentens namn</label>
            <input
              id="conductorName"
              maxLength={200}
              value={draft.conductorName}
              onChange={(e) =>
                setDraft({ ...draft, conductorName: e.target.value })
              }
              placeholder="Namn på dirigenten"
            />
          </div>
          <div>
            <label htmlFor="conductorAbout">Om dirigenten</label>
            <textarea
              id="conductorAbout"
              maxLength={10000}
              rows={6}
              value={draft.conductorAbout}
              onChange={(e) =>
                setDraft({ ...draft, conductorAbout: e.target.value })
              }
              placeholder="Skriv en presentation av dirigenten."
            />
          </div>
          <div>
            <label htmlFor="conductorImage">
              Bild på dirigenten · valfritt
            </label>
            <select
              id="conductorImage"
              value={draft.conductorImage}
              onChange={(e) =>
                setDraft({ ...draft, conductorImage: e.target.value })
              }
            >
              <option value="">Ingen bild</option>
              {images
                .filter(
                  (image) =>
                    !("deletionPending" in image && image.deletionPending),
                )
                .map((image) => (
                  <option key={image.id} value={imageAddress(image.id)}>
                    {imageChoiceLabel(image)}
                  </option>
                ))}
            </select>
            <p>
              <AdminLink href="/admin/images/">
                Välj en bild ur bildbiblioteket
              </AdminLink>
            </p>
          </div>
          <div>
            <label htmlFor="day">Repetition: dag och eventuell tid</label>
            <input
              id="day"
              required
              value={draft.day}
              onChange={(e) => setDraft({ ...draft, day: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="image">Bild</label>
            <select
              id="image"
              value={draft.image}
              onChange={(e) => setDraft({ ...draft, image: e.target.value })}
            >
              {images
                .filter(
                  (image) =>
                    !("deletionPending" in image && image.deletionPending),
                )
                .map((image) => (
                  <option key={image.id} value={imageAddress(image.id)}>
                    {imageChoiceLabel(image)}
                  </option>
                ))}
            </select>
            <p>
              <AdminLink href="/admin/images/">Öppna bildbiblioteket</AdminLink>
            </p>
          </div>
        </fieldset>
        <PublicationRecovery {...publication} />
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={writesPaused}>
            Spara utkast
          </button>
          <AdminLink
            className="admin-button admin-secondary"
            href={`/admin/choirs/${id}/preview/`}
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </AdminLink>
          <button
            type="button"
            className="admin-button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => runPublicationAction("publish")}
          >
            Publicera
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              type="button"
              className="admin-button"
              disabled={writesPaused}
              onClick={() => runPublicationAction("refresh")}
            >
              Försök uppdatera igen
            </button>
          )}
        </div>
        <p className="admin-help">
          Förhandsvisningen visar det sparade utkastet.
        </p>
      </form>
    </section>
  );
}
