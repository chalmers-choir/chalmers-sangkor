import { useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ConcertContent } from "@/features/concerts/contract";

export type ConcertSectionProps = {
  disabled: boolean;
  draft: ConcertContent;
  setDraft: (value: ConcertContent) => void;
};

export function TextFields({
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

export function FieldSummary({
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

export function EditSection({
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
