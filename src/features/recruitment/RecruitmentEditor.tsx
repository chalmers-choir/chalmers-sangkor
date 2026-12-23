"use client";

import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { SwitchField } from "@/components/admin/SwitchField";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type RecruitmentContent } from "@/features/recruitment/contract";
import type { ownerRecruitment } from "@/features/recruitment/server";

import { recruitmentAction, reloadRecruitment } from "./actions";

type State = Awaited<ReturnType<typeof ownerRecruitment>>;

/** The text and link fields that belong to each application status. */
const statusFields = {
  open: {
    name: "Ansökan är öppen",
    text: "applicationText",
    url: "applicationUrl",
    urlLabel: "Ansökningslänk (https)",
    button: "Ansök till kören",
  },
  closed: {
    name: "Ansökan är stängd",
    text: "interestText",
    url: "interestUrl",
    urlLabel: "Länk till intresseformulär (https)",
    button: "Anmäl intresse",
  },
} as const;

export function RecruitmentEditor({ initial }: { initial: State }) {
  const editor = usePublicationEditor(
    initial,
    reloadRecruitment,
    recruitmentAction,
  );
  const { draft, setDraft, pending } = editor;

  return (
    <PublicationForm
      title="Redigera rekrytering"
      editor={editor}
      previewHref="/admin/recruitment/preview/"
    >
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold">Ansökningsperiod</h2>
        <SwitchField
          checked={draft.status === "open"}
          disabled={pending}
          onCheckedChange={(open) =>
            setDraft({ ...draft, status: open ? "open" : "closed" })
          }
        >
          Ansökan är öppen
        </SwitchField>
        <p className="text-sm text-muted-foreground">
          {draft.status === "open"
            ? "Utkastet visar information för öppen ansökan."
            : "Utkastet visar information för stängd ansökan."}
        </p>
        <Field>
          <FieldLabel htmlFor="semester">Period eller termin</FieldLabel>
          <Input
            id="semester"
            required
            value={draft.semester}
            onChange={(event) =>
              setDraft({ ...draft, semester: event.target.value })
            }
          />
        </Field>
      </section>
      <section className="space-y-5 border-t pt-5">
        <div>
          <h2 className="font-heading text-lg font-semibold">
            Information till sökande
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Förbered båda versionerna. Den valda statusen avgör vilken som visas
            efter publicering.
          </p>
        </div>
        {(["open", "closed"] as const).map((status) => (
          <ApplicationFields
            key={status}
            status={status}
            editing={draft}
            setEditing={setDraft}
          />
        ))}
      </section>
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
    <fieldset className="space-y-3 border-t pt-4">
      <legend className="sr-only">{fields.name}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{fields.name}</h3>
        {editing.status === status && (
          <span className="rounded-full bg-[#edf2e8] px-2 py-0.5 text-xs text-[#344b39]">
            Vald i utkastet
          </span>
        )}
      </div>
      <Field>
        <FieldLabel htmlFor={`recruitment-text-${status}`}>
          Information när ansökan är {status === "open" ? "öppen" : "stängd"}
        </FieldLabel>
        <Textarea
          id={`recruitment-text-${status}`}
          rows={3}
          value={editing[fields.text]}
          onChange={(event) =>
            setEditing({ ...editing, [fields.text]: event.target.value })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`recruitment-url-${status}`}>
          {fields.urlLabel}
        </FieldLabel>
        <Input
          id={`recruitment-url-${status}`}
          type="url"
          value={editing[fields.url]}
          onChange={(event) =>
            setEditing({ ...editing, [fields.url]: event.target.value })
          }
        />
        <FieldDescription>
          Visas som knappen ”{fields.button}”. Text och länk krävs för den valda
          statusen vid publicering.
        </FieldDescription>
      </Field>
    </fieldset>
  );
}
