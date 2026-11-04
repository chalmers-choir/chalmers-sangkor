"use client";
import { stockholmInput, stockholmDate } from "@/lib/concerts/time";
import { useState, useTransition } from "react";
import Image from "next/image";
import {
  imageAddress,
  imageVersion,
  type LibraryImage,
} from "@/lib/media/contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ConcertContent } from "@/lib/concerts/contract";
import type { ownerConcert } from "@/lib/concerts/server";
import { concertAction } from "./actions";
type State = Awaited<ReturnType<typeof ownerConcert>>;
const groups: {
  title: string;
  fields: [keyof ConcertContent, string, boolean?][];
}[] = [
  {
    title: "Konsert och kort presentation",
    fields: [
      ["title", "Konsertens namn"],
      ["label", "Etikett"],
      ["shortTitle", "Rubrik i konsertkortet"],
      ["description", "Beskrivning", true],
    ],
  },
  {
    title: "Konsertsidan",
    fields: [
      ["headline", "Sidans huvudrubrik"],
      ["bodyHeading", "Rubrik över konserttext"],
      ["detailsHeading", "Rubrik över praktisk information"],
      ["paymentNote", "Betalningsinformation", true],
    ],
  },
  {
    title: "Plats och biljetter",
    fields: [
      ["venue", "Lokal"],
      ["address", "Adress"],
      ["ticketUrl", "Biljettlänk (https)"],
      ["ticketLabel", "Text på biljettknappen"],
    ],
  },
  {
    title: "Bildtexter i denna konsert",
    fields: [
      ["imageCredit", "Fotograf / bildkälla (om känt)"],
      ["featureAlt", "Bildbeskrivning i konsertkortet"],
      ["detailAlt", "Bildbeskrivning på konsertsidan"],
    ],
  },
];
export function ConcertEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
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
  function act(operation: "save" | "publish" | "restore" | "refresh") {
    setError("");
    setMessage("");
    start(async () => {
      try {
        const result = await concertAction(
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
          "Svaret kunde inte hämtas. Läs in senaste versionen innan du försöker publicera eller återställa igen.",
        );
      }
    });
  }
  return (
    <section className="admin-panel">
      <Link href="/admin/" prefetch={false}>
        ← Administration
      </Link>
      <h1>Redigera konsert</h1>
      <p className="admin-help">
        Konsertens adress är /konserter/julkonsert-2026/. Text, föreställningar
        och priser publiceras tillsammans.
      </p>
      <div className="publication-status" aria-live="polite">
        <p>
          {dirty ? "Osparade ändringar" : "Utkast sparat"} ·{" "}
          {unpublished
            ? "Opublicerade ändringar"
            : "Utkastet motsvarar publiceringen"}
        </p>
        <p>
          {state.current ? "Publicerad" : "Inte publicerad"}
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
        <fieldset disabled={pending}>
          <legend>Konsertens bild</legend>
          <p className="admin-help">
            Välj en kontrollerad bild. Bildtexterna nedan hör till denna konsert
            och återställs tillsammans med publiceringen.{" "}
            <Link href="/admin/images/" prefetch={false}>
              Öppna bildbiblioteket →
            </Link>
          </p>
          <label htmlFor="concert-image">Bild ur biblioteket</label>
          <select
            id="concert-image"
            value={imageVersion(draft.image) ?? ""}
            onChange={(event) => {
              const image = images.find(
                (entry) => entry.id === event.target.value,
              );
              if (image)
                setDraft({
                  ...draft,
                  image: imageAddress(image.id),
                  imageCredit: image.credit,
                  featureAlt: image.alt,
                  detailAlt: image.alt,
                });
            }}
            required
          >
            <option value="" disabled>
              Välj en bild
            </option>
            {images.map((image) => (
              <option key={image.id} value={image.id}>
                {image.alt} · {image.credit}
              </option>
            ))}
          </select>
          {imageVersion(draft.image) && (
            <Image
              className="media-selection"
              src={imageAddress(imageVersion(draft.image)!, true)}
              alt={draft.detailAlt}
              width={600}
              height={400}
              unoptimized
              style={{
                objectPosition: `${draft.detailFocal?.x ?? 50}% ${draft.detailFocal?.y ?? 50}%`,
              }}
            />
          )}
          {(["featureFocal", "detailFocal"] as const).map((key) => (
            <div key={key}>
              <h3>
                {key === "featureFocal"
                  ? "Fokus i konsertkortet"
                  : "Fokus på konsertsidan"}
              </h3>
              {(["x", "y"] as const).map((axis) => (
                <div key={axis}>
                  <label htmlFor={`${key}-${axis}`}>
                    {axis === "x" ? "Vågrätt" : "Lodrätt"} fokus ·{" "}
                    {draft[key]?.[axis] ?? 50} %
                  </label>
                  <input
                    id={`${key}-${axis}`}
                    type="range"
                    min={0}
                    max={100}
                    value={draft[key]?.[axis] ?? 50}
                    onChange={(event) =>
                      field(key, {
                        x: draft[key]?.x ?? 50,
                        y: draft[key]?.y ?? 50,
                        [axis]: Number(event.target.value),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          ))}
        </fieldset>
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
                    required
                    rows={4}
                  />
                ) : (
                  <input
                    id={key}
                    value={draft[key] as string}
                    onChange={(event) => field(key, event.target.value)}
                    required={key !== "imageCredit"}
                  />
                )}
              </div>
            ))}
            {group.title === "Konsertsidan" &&
              draft.paragraphs.map((paragraph, index) => (
                <div key={index}>
                  <label htmlFor={`paragraph-${index}`}>
                    Konserttext, stycke {index + 1}
                  </label>
                  <textarea
                    id={`paragraph-${index}`}
                    rows={5}
                    value={paragraph}
                    onChange={(event) =>
                      field(
                        "paragraphs",
                        draft.paragraphs.map((value, i) =>
                          i === index ? event.target.value : value,
                        ),
                      )
                    }
                    required
                  />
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
                  required
                />
              </div>
              <button
                className="admin-button admin-secondary"
                type="button"
                disabled={draft.performances.length === 1}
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
                  required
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
                  required
                />
              </div>
              <button
                className="admin-button admin-secondary"
                type="button"
                disabled={draft.prices.length === 1}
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
            {error} <a href="/admin/concert/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button className="admin-button" disabled={pending} type="submit">
            Spara utkast
          </button>
          <Link
            className="admin-button admin-secondary"
            href="/admin/concert/preview/"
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
          Förhandsvisning visar ditt sparade utkast. Återställning ändrar bara
          publiceringen och behåller utkastet. Redan öppna besökarsidor kan
          behöva navigeras till eller laddas om.
        </p>
      </form>
      <Link href="/konserter/julkonsert-2026/">Visa publicerad konsert →</Link>
    </section>
  );
}
