"use client";

import { AdminSection } from "@/components/admin/AdminSection";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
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
  aboutSlug,
  initial,
  images,
}: {
  id: string;
  name: string;
  aboutSlug: string;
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
      title={name}
      description="Körens egen sida under Om kören. Den korta texten och bilden visas också på översiktskorten på startsidan och Om kören."
      editor={editor}
      back={{ href: "/admin/pages/", label: "Sidor" }}
      previewHref={`/admin/pages/choirs/${id}/preview/`}
      publicLink={{
        href: `/om-oss/${aboutSlug}/`,
        label: "Visa publicerad sida",
      }}
    >
      <AdminSection title="Översiktskort">
        <Field>
          <FieldLabel htmlFor="description">Kort presentation</FieldLabel>
          <Textarea
            id="description"
            required
            maxLength={1000}
            rows={3}
            value={draft.description}
            onChange={(e) => update({ description: e.target.value })}
          />
          <FieldDescription>
            En eller två meningar. Visas också på körens sida om den längre
            presentationen är tom.
          </FieldDescription>
        </Field>

        <ImageSelect
          id="image"
          label="Bild"
          value={draft.image}
          onChange={(image) => update({ image })}
          images={images}
        />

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
      </AdminSection>

      <RichTextEditor
        id="longDescription"
        label={`Om ${name}`}
        description="Visas på körens sida under rubriken, ovanför fakta om stämmor och repetitioner."
        value={draft.longDescription}
        onChange={(longDescription) => update({ longDescription })}
        images={images}
        placeholder="Berätta om körens uttryck, verksamhet och gemenskap."
        width={560}
        accent={`var(--${id})`}
      />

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

        <ImageSelect
          id="conductorImage"
          label="Porträtt · valfritt"
          value={draft.conductorImage}
          onChange={(conductorImage) => update({ conductorImage })}
          images={images}
          noneLabel="Ingen bild"
        />

        <RichTextEditor
          id="conductorAbout"
          label="Om dirigenten"
          value={draft.conductorAbout}
          onChange={(conductorAbout) => update({ conductorAbout })}
          images={images}
          placeholder="Skriv en presentation av dirigenten."
          width={400}
          accent={`var(--${id})`}
        />
      </AdminSection>
    </PublicationForm>
  );
}
