import Image from "next/image";
import { AdminLink } from "@/components/admin/AdminLink";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/features/media/contract";
import type { ConcertContent } from "@/features/concerts/contract";
import {
  EditSection,
  FieldSummary,
  TextFields,
  type ConcertSectionProps,
} from "./EditSection";

const concertFields: [keyof ConcertContent, string, boolean?][] = [
  ["title", "Konsertens namn"],
  ["description", "Kort beskrivning", true],
  ["longDescription", "Lång beskrivning", true],
];

const choirs = [
  ["mk", "Manskören (MK)"],
  ["dk", "Damkören (DK)"],
  ["kk", "Kammarkören (KK)"],
] as const;

export function ConcertDetails({
  draft,
  setDraft,
  disabled,
  images,
}: ConcertSectionProps & { images: LibraryImage[] }) {
  return (
    <EditSection
      title="Konsert"
      draft={draft}
      setDraft={setDraft}
      disabled={disabled}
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
                  src={editing.image.replace("/media/", "/api/admin/media/")}
                  alt=""
                  style={{
                    objectPosition: `${editing.featureFocal?.x ?? 50}% ${editing.featureFocal?.y ?? 50}%`,
                  }}
                />
                <label htmlFor="concert-focal-x">Bildutsnitt i sidled</label>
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
                <label htmlFor="concert-focal-y">Bildutsnitt i höjdled</label>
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
              <AdminLink href="/admin/images/">Öppna bildbanken</AdminLink>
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
  );
}
