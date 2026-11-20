"use client";

import { EditDialogCard } from "@/components/admin/EditDialogCard";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { SwitchField } from "@/components/admin/SwitchField";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  selectedRecruitment,
  type RecruitmentContent,
} from "@/features/recruitment/contract";
import type { ownerRecruitment } from "@/features/recruitment/server";

import { recruitmentAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerRecruitment>>;

/** The text and link fields that belong to each application status. */
const statusFields = {
  open: {
    name: "öppen",
    text: "applicationText",
    url: "applicationUrl",
    urlLabel: "Ansökningslänk (https)",
    button: "Ansök till kören",
  },
  closed: {
    name: "stängd",
    text: "interestText",
    url: "interestUrl",
    urlLabel: "Länk till intresseformulär (https)",
    button: "Anmäl intresse",
  },
} as const;

export function RecruitmentEditor({ initial }: { initial: State }) {
  const editor = usePublicationEditor(
    initial,
    "/api/admin/recruitment/",
    recruitmentAction,
  );
  const { draft, setDraft, pending } = editor;
  const fields = statusFields[draft.status];
  const selected = selectedRecruitment(draft);

  return (
    <PublicationForm
      title="Redigera rekrytering"
      editor={editor}
      previewHref="/admin/recruitment/preview/"
    >
      <SwitchField
        checked={draft.status === "open"}
        disabled={pending}
        onCheckedChange={(open) =>
          setDraft({ ...draft, status: open ? "open" : "closed" })
        }
      >
        Ansökan är {fields.name}
      </SwitchField>

      <EditDialogCard
        title="period eller termin"
        value={draft}
        onChange={setDraft}
        disabled={pending}
        summary={<p>{draft.semester}</p>}
      >
        {(editing, setEditing) => (
          <Field>
            <FieldLabel htmlFor="semester">Period eller termin</FieldLabel>
            <Input
              id="semester"
              required
              value={editing.semester}
              onChange={(event) =>
                setEditing({ ...editing, semester: event.target.value })
              }
            />
          </Field>
        )}
      </EditDialogCard>

      <EditDialogCard
        key={draft.status}
        title={`${fields.name} ansökan`}
        value={draft}
        onChange={setDraft}
        disabled={pending}
        summary={
          <div className="space-y-2">
            <p>{selected.text || "Ingen text angiven."}</p>
            <p className="text-muted-foreground">
              {selected.url
                ? `${fields.button}: ${selected.url}`
                : "Ingen länk angiven."}
            </p>
          </div>
        }
      >
        {(editing, setEditing) => (
          <ApplicationFields
            status={draft.status}
            editing={editing}
            setEditing={setEditing}
          />
        )}
      </EditDialogCard>
    </PublicationForm>
  );
}

function ApplicationFields({
  status,
  editing,
  setEditing,
}: {
  status: RecruitmentContent["status"];
  editing: RecruitmentContent;
  setEditing: (value: RecruitmentContent) => void;
}) {
  const fields = statusFields[status];

  return (
    <>
      <Field>
        <FieldLabel htmlFor="recruitment-text">Information</FieldLabel>
        <Textarea
          id="recruitment-text"
          rows={5}
          value={editing[fields.text]}
          onChange={(event) =>
            setEditing({ ...editing, [fields.text]: event.target.value })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="recruitment-url">{fields.urlLabel}</FieldLabel>
        <Input
          id="recruitment-url"
          type="url"
          value={editing[fields.url]}
          onChange={(event) =>
            setEditing({ ...editing, [fields.url]: event.target.value })
          }
        />
        <FieldDescription>
          Text och länk för vald status krävs vid publicering.
        </FieldDescription>
      </Field>
    </>
  );
}
