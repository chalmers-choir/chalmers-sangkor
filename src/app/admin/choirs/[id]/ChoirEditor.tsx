"use client";
import { useState, useTransition } from "react";
import Link from "@/app/admin/AdminLink";
import { useRouter } from "next/navigation";
import type { ownerChoir } from "@/lib/choirs/server";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/lib/media/contract";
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
  const [state, setState] = useState(initial),
    [draft, setDraft] = useState(initial.working),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working),
    unpublished =
      JSON.stringify(state.working) !== JSON.stringify(state.current);
  function act(operation: "save" | "publish" | "refresh") {
    setMessage("");
    setError("");
    start(async () => {
      try {
        const result = await choirAction(
          id,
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
        setError("Kunde inte spara. Läs in senaste versionen och försök igen.");
      }
    });
  }
  return (
    <section className="admin-panel">
      <div className="faq-panel-top">
        <Link href="/admin/choirs/">← Körer</Link>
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
              <Link href="/admin/images/">Välj en bild ur bildbiblioteket</Link>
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
              <Link href="/admin/images/">Öppna bildbiblioteket</Link>
            </p>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending}>
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href={`/admin/choirs/${id}/preview/`}
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </Link>
          <button
            type="button"
            className="admin-button"
            disabled={pending || dirty || !unpublished || state.refreshPending}
            onClick={() => act("publish")}
          >
            Publicera
          </button>
          {state.refreshPending && (
            <button
              type="button"
              className="admin-button"
              onClick={() => act("refresh")}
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
