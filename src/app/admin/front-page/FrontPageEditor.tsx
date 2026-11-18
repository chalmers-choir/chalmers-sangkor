"use client";
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, X } from "lucide-react";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import { useRouter } from "next/navigation";
import type { ownerFrontPage } from "@/lib/front-page/server";
import { sectionLabels } from "@/lib/front-page/contract";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/lib/media/contract";
import Image from "next/image";
import { HomeHero } from "@/components/HomeHero";
import { frontPageAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerFrontPage>>;
export function FrontPageEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const publication = usePublicationRecovery(initial, "/api/admin/front-page/");
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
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
        const result = await frontPageAction(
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
    const sections = [...draft.sections];
    const other = index + offset;
    [sections[index], sections[other]] = [sections[other], sections[index]];
    setDraft({ ...draft, sections });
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
      <h1>Redigera startsidan</h1>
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
        <div className="front-page-preview-heading">
          <h2>Inledning · alltid först</h2>
          <Dialog.Root>
            <Dialog.Trigger className="concert-edit-trigger" disabled={pending}>
              <Pencil size={18} aria-hidden="true" /> Redigera
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="concert-dialog-backdrop" />
              <Dialog.Popup className="concert-dialog concert-edit-dialog">
                <div className="concert-dialog-heading">
                  <Dialog.Title>Redigera inledning</Dialog.Title>
                  <Dialog.Close
                    className="concert-dialog-close"
                    aria-label="Stäng"
                  >
                    <X size={20} />
                  </Dialog.Close>
                </div>
                <div className="admin-form concert-dialog-fields">
                  <label htmlFor="hero-title">Rubrik</label>
                  <textarea
                    id="hero-title"
                    required
                    maxLength={250}
                    rows={3}
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                  />
                  <p className="admin-help">
                    En radbrytning i texten ger en ny rad i rubriken.
                  </p>
                  <label htmlFor="hero-description">Inledningstext</label>
                  <textarea
                    id="hero-description"
                    required
                    maxLength={2000}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                  />
                  <label htmlFor="hero-image">Huvudbild</label>
                  <select
                    id="hero-image"
                    value={draft.image}
                    onChange={(e) => {
                      const image = images.find(
                        (image) => imageAddress(image.id) === e.target.value,
                      );
                      if (image)
                        setDraft({
                          ...draft,
                          image: e.target.value,
                          alt: image.alt,
                          credit: image.credit,
                        });
                    }}
                  >
                    {images
                      .filter((image) => !image.deletionPending)
                      .map((image) => (
                        <option key={image.id} value={imageAddress(image.id)}>
                          {imageChoiceLabel(image)}
                        </option>
                      ))}
                  </select>
                  <Image
                    unoptimized
                    className="front-page-image-selection"
                    src={draft.image.replace("/media/", "/api/admin/media/")}
                    alt={draft.alt}
                    width={900}
                    height={600}
                    style={{
                      objectPosition: `${draft.focal.x}% ${draft.focal.y}%`,
                    }}
                  />
                  {draft.credit && <p>Foto: {draft.credit}</p>}
                  <p className="admin-help">
                    Bildbeskrivning och fotograf följer med från{" "}
                    <Link href="/admin/images/">bildbiblioteket</Link>.
                  </p>
                  <details>
                    <summary>Justera bildutsnitt (valfritt)</summary>
                    <label htmlFor="hero-focal-x">Bildens fokus i sidled</label>
                    <input
                      id="hero-focal-x"
                      type="range"
                      min="0"
                      max="100"
                      value={draft.focal.x}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          focal: { ...draft.focal, x: Number(e.target.value) },
                        })
                      }
                    />
                    <label htmlFor="hero-focal-y">
                      Bildens fokus i höjdled
                    </label>
                    <input
                      id="hero-focal-y"
                      type="range"
                      min="0"
                      max="100"
                      value={draft.focal.y}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          focal: { ...draft.focal, y: Number(e.target.value) },
                        })
                      }
                    />
                  </details>
                  {(["primary", "secondary"] as const).map((key, index) => (
                    <div key={key} className="editor-row">
                      <div>
                        <label htmlFor={`hero-${key}-label`}>
                          Knapp {index + 1} · text
                        </label>
                        <input
                          id={`hero-${key}-label`}
                          required
                          maxLength={100}
                          value={draft[key].label}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [key]: { ...draft[key], label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor={`hero-${key}-href`}>
                          Knapp {index + 1} · länk
                        </label>
                        <input
                          id={`hero-${key}-href`}
                          required
                          maxLength={2000}
                          value={draft[key].href}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [key]: { ...draft[key], href: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                  ))}
                  <p className="admin-help">
                    Länka till en sida på webbplatsen med / eller till en
                    HTTPS-adress.
                  </p>
                </div>
                <Dialog.Close className="admin-button admin-secondary">
                  Klart
                </Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        <div
          className="front-page-hero-preview"
          aria-label="Förhandsvisning av inledningen"
          onClickCapture={(event) => event.preventDefault()}
        >
          <HomeHero
            content={draft}
            image={
              <Image
                unoptimized
                src={draft.image.replace("/media/", "/api/admin/media/")}
                alt={draft.alt}
                fill
                sizes="(max-width: 800px) 100vw, 55vw"
                style={{
                  objectPosition: `${draft.focal.x}% ${draft.focal.y}%`,
                }}
              />
            }
          />
        </div>
        <fieldset disabled={pending}>
          <legend>Avsnitt under inledningen</legend>
          <p className="admin-help">
            Konserter visar automatiskt alla kommande publicerade konserter, med
            nästa konsert först. Rekrytering visar även information när ansökan
            är stängd.
          </p>
          {draft.sections.map((section, index) => (
            <div key={section.id} className="front-page-section-row">
              <h2>{sectionLabels[section.id]}</h2>
              <div className="front-page-row-actions">
                <button
                  type="button"
                  aria-label={`${section.visible ? "Dölj" : "Visa"} ${sectionLabels[section.id].toLocaleLowerCase("sv-SE")}`}
                  aria-pressed={section.visible}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      sections: draft.sections.map((s) =>
                        s.id === section.id ? { ...s, visible: !s.visible } : s,
                      ),
                    })
                  }
                >
                  {section.visible ? (
                    <Eye aria-hidden="true" />
                  ) : (
                    <EyeOff aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Flytta ${sectionLabels[section.id].toLocaleLowerCase("sv-SE")} uppåt`}
                >
                  <ArrowUp aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={index === draft.sections.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Flytta ${sectionLabels[section.id].toLocaleLowerCase("sv-SE")} nedåt`}
                >
                  <ArrowDown aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </fieldset>
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error} <a href="/admin/front-page/">Läs in senaste versionen</a>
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
            href="/admin/front-page/preview/"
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
        <p className="admin-help">
          Förhandsvisningen visar det sparade utkastet.
        </p>
      </form>
      <Link href="/">Visa publicerad startsida →</Link>
    </section>
  );
}
