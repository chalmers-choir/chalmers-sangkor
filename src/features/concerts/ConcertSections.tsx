"use client";

import type { ReactNode } from "react";

import { EditDialogCard } from "@/components/admin/EditDialogCard";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ConcertContent } from "@/features/concerts/contract";
import { stockholmDate, stockholmInput } from "@/features/concerts/time";
import type { LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

type SectionProps = {
  draft: ConcertContent;
  setDraft: (value: ConcertContent) => void;
  disabled: boolean;
};

type Edit = (change: Partial<ConcertContent>) => void;

/** The concert's text, image and choirs, then its performances, then tickets. */
export function ConcertSections({
  images,
  ...section
}: SectionProps & { images: LibraryImage[] }) {
  return (
    <>
      <ConcertSection title="Konsert" {...section} summary={detailsSummary}>
        {(editing, edit) => (
          <DetailsFields editing={editing} edit={edit} images={images} />
        )}
      </ConcertSection>
      <ConcertSection
        title="Föreställningar"
        {...section}
        summary={performancesSummary}
      >
        {(editing, edit) => <PerformanceFields editing={editing} edit={edit} />}
      </ConcertSection>
      <ConcertSection
        title="Biljetter och priser"
        {...section}
        summary={ticketsSummary}
      >
        {(editing, edit) => <TicketFields editing={editing} edit={edit} />}
      </ConcertSection>
    </>
  );
}

function ConcertSection({
  title,
  draft,
  setDraft,
  disabled,
  summary,
  children,
}: SectionProps & {
  title: string;
  summary: (draft: ConcertContent) => [string, string][];
  children: (editing: ConcertContent, edit: Edit) => ReactNode;
}) {
  return (
    <EditDialogCard
      title={title}
      value={draft}
      onChange={setDraft}
      disabled={disabled}
      summary={
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
          {summary(draft).map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="line-clamp-2">{value || "Inte angivet"}</dd>
            </div>
          ))}
        </dl>
      }
    >
      {(editing, setEditing) =>
        children(editing, (change) => setEditing({ ...editing, ...change }))
      }
    </EditDialogCard>
  );
}

const choirs = [
  ["mk", "Manskören (MK)"],
  ["dk", "Damkören (DK)"],
  ["kk", "Kammarkören (KK)"],
] as const;

function detailsSummary(draft: ConcertContent): [string, string][] {
  return [
    ["Konsertens namn", draft.title],
    ["Kort beskrivning", draft.description],
    ["Lång beskrivning", draft.longDescription],
    ["Bild", draft.image ? "Bild vald" : "Ingen bild vald"],
    [
      "Medverkande körer",
      draft.performingChoirs.map((id) => id.toUpperCase()).join(", ") ||
        "Inga valda",
    ],
  ];
}

function TextField({
  id,
  label,
  value,
  onChange,
  rows,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Renders a multi-line field with this many rows. */
  rows?: number;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {rows ? (
        <Textarea
          id={id}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function DetailsFields({
  editing,
  edit,
  images,
}: {
  editing: ConcertContent;
  edit: Edit;
  images: LibraryImage[];
}) {
  const focal = editing.featureFocal ?? { x: 50, y: 50 };

  function toggleChoir(id: (typeof choirs)[number][0], checked: boolean) {
    const others = editing.performingChoirs.filter((choir) => choir !== id);
    edit({ performingChoirs: checked ? [...others, id] : others });
  }

  return (
    <>
      <TextField
        id="title"
        label="Konsertens namn"
        value={editing.title}
        onChange={(title) => edit({ title })}
      />
      <TextField
        id="description"
        label="Kort beskrivning"
        rows={3}
        value={editing.description}
        onChange={(description) => edit({ description })}
      />
      <TextField
        id="longDescription"
        label="Lång beskrivning"
        rows={8}
        value={editing.longDescription}
        onChange={(longDescription) => edit({ longDescription })}
      />

      <ImageSelect
        id="concert-image"
        label="Bild ur bildbanken"
        value={editing.image}
        onChange={(image) => edit({ image, featureFocal: undefined })}
        images={images}
        noneLabel="Ingen bild"
        preview
      />
      {editing.image && (
        <details className="space-y-3 text-sm">
          <summary className="cursor-pointer font-medium">
            Justera bildutsnitt på konsertkortet
          </summary>
          {(
            [
              ["x", "Bildutsnitt i sidled"],
              ["y", "Bildutsnitt i höjdled"],
            ] as const
          ).map(([axis, label]) => (
            <Field key={axis}>
              <FieldLabel htmlFor={`concert-focal-${axis}`}>{label}</FieldLabel>
              <input
                id={`concert-focal-${axis}`}
                type="range"
                min="0"
                max="100"
                className="w-full accent-primary"
                value={focal[axis]}
                onChange={(event) =>
                  edit({
                    featureFocal: {
                      ...focal,
                      [axis]: Number(event.target.value),
                    },
                  })
                }
              />
            </Field>
          ))}
          <FieldDescription>
            Utsnittet kan variera med skärmstorleken. Bilden på konsertsidan
            påverkas inte.
          </FieldDescription>
        </details>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">
          Medverkande körer (valfritt)
        </legend>
        {choirs.map(([id, label]) => (
          <Label key={id} className="font-normal">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={editing.performingChoirs.includes(id)}
              onChange={(event) => toggleChoir(id, event.target.checked)}
            />
            {label}
          </Label>
        ))}
      </fieldset>
    </>
  );
}

function formatPerformance(date: string) {
  if (!Number.isFinite(Date.parse(date))) return date || "Datum saknas";

  return new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Stockholm",
  }).format(new Date(date));
}

function performancesSummary(draft: ConcertContent): [string, string][] {
  return [
    ["Lokal", draft.venue],
    ["Adress", draft.address],
    [
      "Datum och tid",
      draft.performances
        .map((show) => formatPerformance(show.date))
        .join(" · ") || "Inga föreställningar",
    ],
  ];
}

/** The datetime-local value for a stored instant, in Swedish time. */
function localInput(date: string) {
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/.test(date);
  return Number.isFinite(Date.parse(date)) && hasOffset
    ? stockholmInput(date)
    : date;
}

function PerformanceFields({
  editing,
  edit,
}: {
  editing: ConcertContent;
  edit: Edit;
}) {
  const performances = editing.performances;

  return (
    <>
      <TextField
        id="venue"
        label="Lokal"
        value={editing.venue}
        onChange={(venue) => edit({ venue })}
      />
      <TextField
        id="address"
        label="Adress"
        value={editing.address}
        onChange={(address) => edit({ address })}
      />
      <FieldDescription>
        Ange datum och klockslag i svensk tid. Antalet föreställningar visas
        automatiskt på webbplatsen.
      </FieldDescription>

      {performances.map((show, index) => (
        <div key={index} className="flex items-end gap-2">
          <Field className="flex-1">
            <FieldLabel htmlFor={`show-${index}`}>
              Föreställning {index + 1}
            </FieldLabel>
            <Input
              id={`show-${index}`}
              type="datetime-local"
              value={localInput(show.date)}
              onChange={(event) =>
                edit({
                  performances: performances.map((value, i) =>
                    i === index
                      ? { date: stockholmDate(event.target.value) }
                      : value,
                  ),
                })
              }
            />
          </Field>
          <Button
            variant="outline"
            type="button"
            onClick={() =>
              edit({ performances: performances.filter((_, i) => i !== index) })
            }
          >
            Ta bort<span className="sr-only"> föreställning {index + 1}</span>
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        type="button"
        onClick={() => edit({ performances: [...performances, { date: "" }] })}
      >
        Lägg till föreställning
      </Button>
    </>
  );
}

function ticketsSummary(draft: ConcertContent): [string, string][] {
  return [
    ["Biljettlänk", draft.ticketUrl],
    ["Betalningsinformation", draft.paymentNote],
    ["Fri entré", draft.isFree ? "Ja" : "Nej"],
    [
      "Priser",
      draft.prices
        .map((price) => `${price.label || "Pris"}: ${price.price || "–"}`)
        .join(" · ") || "Inga priser",
    ],
  ];
}

function TicketFields({
  editing,
  edit,
}: {
  editing: ConcertContent;
  edit: Edit;
}) {
  const prices = editing.prices;

  function setPrice(index: number, change: Partial<(typeof prices)[number]>) {
    edit({
      prices: prices.map((price, i) =>
        i === index ? { ...price, ...change } : price,
      ),
    });
  }

  return (
    <>
      <TextField
        id="ticketUrl"
        label="Biljettlänk (https, valfri)"
        value={editing.ticketUrl}
        onChange={(ticketUrl) => edit({ ticketUrl })}
      />
      <TextField
        id="paymentNote"
        label="Betalningsinformation (valfri)"
        rows={3}
        value={editing.paymentNote}
        onChange={(paymentNote) => edit({ paymentNote })}
      />
      <Label className="font-normal">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={editing.isFree}
          onChange={(event) => edit({ isFree: event.target.checked })}
        />
        Fri entré
      </Label>

      {prices.map((price, index) => (
        <div key={index} className="flex items-end gap-2">
          <Field className="flex-1">
            <FieldLabel htmlFor={`price-label-${index}`}>
              Priskategori {index + 1}
            </FieldLabel>
            <Input
              id={`price-label-${index}`}
              value={price.label}
              onChange={(event) =>
                setPrice(index, { label: event.target.value })
              }
            />
          </Field>
          <Field className="flex-1">
            <FieldLabel htmlFor={`price-${index}`}>Pris {index + 1}</FieldLabel>
            <Input
              id={`price-${index}`}
              value={price.price}
              onChange={(event) =>
                setPrice(index, { price: event.target.value })
              }
            />
          </Field>
          <Button
            variant="outline"
            type="button"
            onClick={() =>
              edit({ prices: prices.filter((_, i) => i !== index) })
            }
          >
            Ta bort<span className="sr-only"> pris {index + 1}</span>
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        type="button"
        onClick={() => edit({ prices: [...prices, { label: "", price: "" }] })}
      >
        Lägg till pris
      </Button>
    </>
  );
}
