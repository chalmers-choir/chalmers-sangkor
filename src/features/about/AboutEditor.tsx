"use client";

import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { ownerAbout } from "@/features/about/server";

import { aboutAction, reloadAbout } from "./actions";

type State = Awaited<ReturnType<typeof ownerAbout>>;

export function AboutEditor({ initial }: { initial: State }) {
  const editor = usePublicationEditor(initial, reloadAbout, aboutAction);
  const { draft, setDraft } = editor;

  return (
    <PublicationForm
      title="Om Chalmers Sångkör"
      description="Texten visas på körens presentationssida. Lämna en tom rad mellan stycken."
      editor={editor}
      previewHref="/admin/about/preview/"
    >
      <section className="space-y-4">
        <h2 className="text-sm font-semibold">Presentation</h2>
        <Field>
          <FieldLabel htmlFor="about-body">Om kören</FieldLabel>
          <Textarea
            id="about-body"
            required
            maxLength={20000}
            rows={14}
            value={draft.body}
            onChange={(event) =>
              setDraft({ ...draft, body: event.target.value })
            }
          />
        </Field>
      </section>
    </PublicationForm>
  );
}
