"use client";

import { AdminSection } from "@/components/admin/AdminSection";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ChoirContent } from "@/features/choirs/contract";
import type { ownerChoir } from "@/features/choirs/server";
import type { LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

import { choirAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerChoir>>;

export function ChoirEditor({
  id,
  name,
  initial,
  images,
}: {
  id: string;
  name: string;
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor(
    initial,
    `/api/admin/choirs/${encodeURIComponent(id)}/`,
    (request) => choirAction(id, request),
    "Kunde inte spara. Läs in senaste versionen och försök igen.",
  );
  const { draft, setDraft } = editor;

  function update(change: Partial<ChoirContent>) {
    setDraft({ ...draft, ...change });
  }

  return (
    <PublicationForm
      title={`Redigera ${name}`}
      description="Den korta texten visas på översiktskort. Den längre texten visas på körens sida tillsammans med dirigentens presentation."
      editor={editor}
      back={{ href: "/admin/choirs/", label: "Körer" }}
      previewHref={`/admin/choirs/${id}/preview/`}
    >
      <AdminSection title="Presentation">
        <Field>
          <FieldLabel htmlFor="description">
            Kort presentation · översiktskort
          </FieldLabel>
          <Textarea
            id="description"
            required
            maxLength={1000}
            rows={4}
            value={draft.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="longDescription">
            Om kören · fördjupad presentation
          </FieldLabel>
          <Textarea
            id="longDescription"
            maxLength={10000}
            rows={9}
            value={draft.longDescription}
            onChange={(e) => update({ longDescription: e.target.value })}
            placeholder="Berätta mer om körens uttryck, verksamhet och gemenskap."
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="day">
            Repetition: dag och eventuell tid
          </FieldLabel>
          <Input
            id="day"
            required
            value={draft.day}
            onChange={(e) => update({ day: e.target.value })}
          />
        </Field>

        <ImageSelect
          id="image"
          label="Bild"
          value={draft.image}
          onChange={(image) => update({ image })}
          images={images}
        />
      </AdminSection>
      <AdminSection title="Dirigent">
        <Field>
          <FieldLabel htmlFor="conductorName">Dirigentens namn</FieldLabel>
          <Input
            id="conductorName"
            maxLength={200}
            value={draft.conductorName}
            onChange={(e) => update({ conductorName: e.target.value })}
            placeholder="Namn på dirigenten"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="conductorAbout">Om dirigenten</FieldLabel>
          <Textarea
            id="conductorAbout"
            maxLength={10000}
            rows={6}
            value={draft.conductorAbout}
            onChange={(e) => update({ conductorAbout: e.target.value })}
            placeholder="Skriv en presentation av dirigenten."
          />
        </Field>

        <ImageSelect
          id="conductorImage"
          label="Bild på dirigenten · valfritt"
          value={draft.conductorImage}
          onChange={(conductorImage) => update({ conductorImage })}
          images={images}
          noneLabel="Ingen bild"
        />
      </AdminSection>
    </PublicationForm>
  );
}
