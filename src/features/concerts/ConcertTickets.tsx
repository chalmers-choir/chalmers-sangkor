import type { ConcertContent } from "@/features/concerts/contract";
import {
  EditSection,
  FieldSummary,
  TextFields,
  type ConcertSectionProps,
} from "./EditSection";

const ticketFields: [keyof ConcertContent, string, boolean?][] = [
  ["ticketUrl", "Biljettlänk (https, valfri)"],
  ["paymentNote", "Betalningsinformation (valfri)", true],
];

export function ConcertTickets({
  draft,
  setDraft,
  disabled,
  pending,
}: ConcertSectionProps & { pending: boolean }) {
  return (
    <EditSection
      title="Biljetter och priser"
      draft={draft}
      setDraft={setDraft}
      disabled={disabled}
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
              onChange={(event) => editField("isFree", event.target.checked)}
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
              editField("prices", [...editing.prices, { label: "", price: "" }])
            }
          >
            Lägg till pris
          </button>
        </>
      )}
    </EditSection>
  );
}
