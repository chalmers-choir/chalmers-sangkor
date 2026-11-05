"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ownerChoir } from "@/lib/choirs/server";
import { imageAddress, type LibraryImage } from "@/lib/media/contract";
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
  function act(operation: "save" | "publish" | "restore" | "refresh") {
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
      <Link href="/admin/choirs/">← Körer</Link>
      <h1>Redigera {name}</h1>
      <p className="admin-help">
        Beskrivning och repetition visas på flera sidor. Bildbeskrivning och
        fotograf hämtas från bildbiblioteket när du väljer en bild.
      </p>
      <div className="publication-status">
        <p>
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {unpublished
            ? "Opublicerade ändringar"
            : "Utkastet motsvarar publiceringen"}
        </p>
        {state.refreshPending && <p>Uppdatering av publika sidor väntar.</p>}
      </div>
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          act("save");
        }}
      >
        <fieldset disabled={pending}>
          <div>
            <label htmlFor="description">Beskrivning</label>
            <textarea
              id="description"
              required
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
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
                    {image.alt}
                    {image.credit ? ` · ${image.credit}` : ""}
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
          <button
            type="button"
            className="admin-button admin-secondary"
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
              className="admin-button"
              onClick={() => act("refresh")}
            >
              Försök uppdatera igen
            </button>
          )}
        </div>
        <p className="admin-help">
          Förhandsvisningen visar det sparade utkastet. Återställning behåller
          utkastet.
        </p>
      </form>
    </section>
  );
}
