import { stockholmInput, stockholmDate } from "@/features/concerts/time";
import type { ConcertContent } from "@/features/concerts/contract";
import {
  EditSection,
  FieldSummary,
  TextFields,
  type ConcertSectionProps,
} from "./EditSection";

const performanceFields: [keyof ConcertContent, string, boolean?][] = [
  ["venue", "Lokal"],
  ["address", "Adress"],
];

export function ConcertPerformances({
  draft,
  setDraft,
  disabled,
  pending,
}: ConcertSectionProps & { pending: boolean }) {
  return (
    <EditSection
      title="Föreställningar"
      draft={draft}
      setDraft={setDraft}
      disabled={disabled}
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
            Ange datum och klockslag i svensk tid. Antalet föreställningar visas
            automatiskt på webbplatsen.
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
              editField("performances", [...editing.performances, { date: "" }])
            }
          >
            Lägg till föreställning
          </button>
        </>
      )}
    </EditSection>
  );
}
