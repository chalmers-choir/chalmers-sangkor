"use client";
import { stockholmInput, stockholmDate } from "@/lib/concerts/time";
import { useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/lib/media/contract";
import Link from "@/app/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationRecovery,
} from "@/app/admin/PublicationRecovery";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { ConcertContent } from "@/lib/concerts/contract";
import type { ownerConcert, ConcertOperation } from "@/lib/concerts/server";
import { concertAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerConcert>>;
const concertFields: [keyof ConcertContent, string, boolean?][] = [
  ["title", "Konsertens namn"],
  ["description", "Kort beskrivning", true],
  ["longDescription", "Lång beskrivning", true],
];
const performanceFields: [keyof ConcertContent, string, boolean?][] = [
  ["venue", "Lokal"],
  ["address", "Adress"],
];
const ticketFields: [keyof ConcertContent, string, boolean?][] = [
  ["ticketUrl", "Biljettlänk (https, valfri)"],
  ["paymentNote", "Betalningsinformation (valfri)", true],
];
const choirs = [
  ["mk", "Manskören (MK)"],
  ["dk", "Damkören (DK)"],
  ["kk", "Kammarkören (KK)"],
] as const;
function TextFields({
  fields,
  editing,
  editField,
}: {
  fields: [keyof ConcertContent, string, boolean?][];
  editing: ConcertContent;
  editField: <K extends keyof ConcertContent>(
    key: K,
    value: ConcertContent[K],
  ) => void;
}) {
  return (
    <>
      {fields.map(([key, label, multiline]) => (
        <div key={key}>
          <label htmlFor={key}>{label}</label>
          {multiline ? (
            <textarea
              id={key}
              value={editing[key] as string}
              onChange={(event) => editField(key, event.target.value)}
              rows={key === "longDescription" ? 8 : 3}
            />
          ) : (
            <input
              id={key}
              value={editing[key] as string}
              onChange={(event) => editField(key, event.target.value)}
            />
          )}
        </div>
      ))}
    </>
  );
}
function FieldSummary({
  fields,
  draft,
}: {
  fields: [keyof ConcertContent, string, boolean?][];
  draft: ConcertContent;
}) {
  return (
    <>
      {fields.map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{(draft[key] as string) || "Inte angivet"}</dd>
        </div>
      ))}
    </>
  );
}
function EditSection({
  title,
  summary,
  disabled,
  draft,
  setDraft,
  children,
}: {
  title: string;
  summary: ReactNode;
  disabled: boolean;
  draft: ConcertContent;
  setDraft: (value: ConcertContent) => void;
  children: (
    editing: ConcertContent,
    editField: <K extends keyof ConcertContent>(
      key: K,
      value: ConcertContent[K],
    ) => void,
  ) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(draft);
  function editField<K extends keyof ConcertContent>(
    key: K,
    value: ConcertContent[K],
  ) {
    setEditing((current) => ({ ...current, [key]: value }));
  }
  return (
    <section className="concert-summary-card">
      <div className="concert-summary-heading">
        <h2>{title}</h2>
        <Dialog.Root
          open={open}
          onOpenChange={(next) => {
            if (next) setEditing(draft);
            setOpen(next);
          }}
        >
          <Dialog.Trigger
            className="concert-edit-trigger"
            disabled={disabled}
            aria-label={`Redigera ${title}`}
          >
            Redigera
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="concert-dialog-backdrop" />
            <Dialog.Popup className="concert-dialog concert-edit-dialog">
              <div className="concert-dialog-heading">
                <Dialog.Title>Redigera {title}</Dialog.Title>
                <Dialog.Close
                  className="concert-dialog-close"
                  aria-label="Stäng"
                >
                  <X aria-hidden="true" />
                </Dialog.Close>
              </div>
              <div className="admin-form concert-dialog-fields">
                {children(editing, editField)}
              </div>
              <div className="editor-actions">
                <button
                  type="button"
                  className="admin-button"
                  onClick={() => {
                    setDraft(editing);
                    setOpen(false);
                  }}
                >
                  Klar
                </button>
                <Dialog.Close className="admin-button admin-secondary">
                  Avbryt
                </Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <div className="concert-summary-content">{summary}</div>
    </section>
  );
}
export function ConcertEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const publication = usePublicationRecovery(
    initial,
    `/api/admin/concert/?id=${encodeURIComponent(initial.id)}`,
  );
  const { state, draft, setDraft, recovery, pending, start } = publication;
  const writesPaused = pending || recovery !== null;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.working);
  const unpublished =
    JSON.stringify(state.working) !== JSON.stringify(state.current);
  function act(operation: ConcertOperation) {
    if (writesPaused) return;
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
        <Link href="/admin/concert/">← Alla konserter</Link>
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
            {!state.current
              ? "Inte publicerad"
              : state.hidden
                ? "Dold"
                : unpublished
                  ? "Opublicerade ändringar"
                  : "Publicerad"}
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
          act("save");
        }}
      >
        <EditSection
          title="Konsert"
          draft={draft}
          setDraft={setDraft}
          disabled={pending && recovery?.kind === "reload"}
          summary={
            <dl>
              <FieldSummary fields={concertFields} draft={draft} />
              <div>
                <dt>Bild</dt>
                <dd>{draft.image ? "Bild vald" : "Ingen bild vald"}</dd>
              </div>
              <div>
                <dt>Medverkande körer</dt>
                <dd>
                  {draft.performingChoirs.length
                    ? draft.performingChoirs
                        .map((id) => id.toUpperCase())
                        .join(", ")
                    : "Inga valda"}
                </dd>
              </div>
            </dl>
          }
        >
          {(editing, editField) => (
            <>
              <TextFields
                fields={concertFields}
                editing={editing}
                editField={editField}
              />
              <div>
                <label htmlFor="concert-image">Bild ur bildbanken</label>
                <select
                  id="concert-image"
                  value={editing.image}
                  onChange={(event) => {
                    editField("image", event.target.value);
                    editField("featureFocal", undefined);
                  }}
                >
                  <option value="">Ingen bild</option>
                  {images
                    .filter((image) => !image.deletionPending)
                    .map((image) => (
                      <option key={image.id} value={imageAddress(image.id)}>
                        {imageChoiceLabel(image)}
                      </option>
                    ))}
                </select>
                {editing.image && (
                  <>
                    <p className="admin-help">
                      Förhandsvisning av bildutsnittet på konsertkortet
                    </p>
                    <Image
                      unoptimized
                      width={800}
                      height={520}
                      className="concert-image-preview"
                      src={editing.image.replace(
                        "/media/",
                        "/api/admin/media/",
                      )}
                      alt=""
                      style={{
                        objectPosition: `${editing.featureFocal?.x ?? 50}% ${editing.featureFocal?.y ?? 50}%`,
                      }}
                    />
                    <label htmlFor="concert-focal-x">
                      Bildutsnitt i sidled
                    </label>
                    <input
                      id="concert-focal-x"
                      type="range"
                      min="0"
                      max="100"
                      value={editing.featureFocal?.x ?? 50}
                      onChange={(event) =>
                        editField("featureFocal", {
                          x: Number(event.target.value),
                          y: editing.featureFocal?.y ?? 50,
                        })
                      }
                    />
                    <label htmlFor="concert-focal-y">
                      Bildutsnitt i höjdled
                    </label>
                    <input
                      id="concert-focal-y"
                      type="range"
                      min="0"
                      max="100"
                      value={editing.featureFocal?.y ?? 50}
                      onChange={(event) =>
                        editField("featureFocal", {
                          x: editing.featureFocal?.x ?? 50,
                          y: Number(event.target.value),
                        })
                      }
                    />
                    <p className="admin-help">
                      Utsnittet kan variera med skärmstorleken. Bilden på
                      konsertsidan påverkas inte.
                    </p>
                  </>
                )}
                <p className="admin-help">
                  <Link href="/admin/images/">Öppna bildbanken</Link>
                </p>
              </div>
              <fieldset className="performing-choirs">
                <legend>Medverkande körer (valfritt)</legend>
                <div className="choir-checkboxes">
                  {choirs.map(([id, label]) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={editing.performingChoirs.includes(id)}
                        onChange={(event) =>
                          editField(
                            "performingChoirs",
                            event.target.checked
                              ? [...editing.performingChoirs, id]
                              : editing.performingChoirs.filter(
                                  (choir) => choir !== id,
                                ),
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </EditSection>
        <EditSection
          title="Föreställningar"
          draft={draft}
          setDraft={setDraft}
          disabled={pending && recovery?.kind === "reload"}
          summary={
            <dl>
              <FieldSummary fields={performanceFields} draft={draft} />
              <div>
                <dt>Datum och tid</dt>
                <dd>
                  {draft.performances.length
                    ? draft.performances
                        .map((show) =>
                          Number.isFinite(Date.parse(show.date))
                            ? new Intl.DateTimeFormat("sv-SE", {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Europe/Stockholm",
                              }).format(new Date(show.date))
                            : show.date || "Datum saknas",
                        )
                        .join(" · ")
                    : "Inga föreställningar"}
                </dd>
              </div>
            </dl>
          }
        >
          {(editing, editField) => (
            <>
              <TextFields
                fields={performanceFields}
                editing={editing}
                editField={editField}
              />
              <p className="admin-help">
                Ange datum och klockslag i svensk tid. Antalet föreställningar
                visas automatiskt på webbplatsen.
              </p>
              {editing.performances.map((show, index) => (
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
                        editField(
                          "performances",
                          editing.performances.map((value, i) =>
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
                      editField(
                        "performances",
                        editing.performances.filter((_, i) => i !== index),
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
                  editField("performances", [
                    ...editing.performances,
                    { date: "" },
                  ])
                }
              >
                Lägg till föreställning
              </button>
            </>
          )}
        </EditSection>
        <EditSection
          title="Biljetter och priser"
          draft={draft}
          setDraft={setDraft}
          disabled={pending && recovery?.kind === "reload"}
          summary={
            <dl>
              <FieldSummary fields={ticketFields} draft={draft} />
              <div>
                <dt>Fri entré</dt>
                <dd>{draft.isFree ? "Ja" : "Nej"}</dd>
              </div>
              <div>
                <dt>Priser</dt>
                <dd>
                  {draft.prices.length
                    ? draft.prices
                        .map(
                          (price) =>
                            `${price.label || "Pris"}: ${price.price || "–"}`,
                        )
                        .join(" · ")
                    : "Inga priser"}
                </dd>
              </div>
            </dl>
          }
        >
          {(editing, editField) => (
            <>
              <TextFields
                fields={ticketFields}
                editing={editing}
                editField={editField}
              />
              <label>
                <input
                  type="checkbox"
                  checked={editing.isFree}
                  onChange={(event) =>
                    editField("isFree", event.target.checked)
                  }
                />
                Fri entré
              </label>
              {editing.prices.map((price, index) => (
                <div className="editor-row" key={index}>
                  <div>
                    <label htmlFor={`price-label-${index}`}>
                      Priskategori {index + 1}
                    </label>
                    <input
                      id={`price-label-${index}`}
                      value={price.label}
                      onChange={(event) =>
                        editField(
                          "prices",
                          editing.prices.map((value, i) =>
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
                        editField(
                          "prices",
                          editing.prices.map((value, i) =>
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
                      editField(
                        "prices",
                        editing.prices.filter((_, i) => i !== index),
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
                  editField("prices", [
                    ...editing.prices,
                    { label: "", price: "" },
                  ])
                }
              >
                Lägg till pris
              </button>
            </>
          )}
        </EditSection>
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error}{" "}
            <a href={`/admin/concert/?id=${encodeURIComponent(state.id)}`}>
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
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => act("publish")}
          >
            Publicera
          </button>
          {
            <button
              className="admin-button admin-secondary"
              type="button"
              disabled={
                writesPaused ||
                state.refreshPending ||
                (!state.current && dirty)
              }
              onClick={() =>
                act(!state.current || state.hidden ? "show" : "hide")
              }
            >
              {!state.current || state.hidden
                ? "Visa på webbplatsen"
                : "Dölj från webbplatsen"}
            </button>
          }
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
