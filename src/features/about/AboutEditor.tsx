"use client";

import { AdminSection } from "@/components/admin/AdminSection";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ownerAbout } from "@/features/about/server";
import type { LibraryImage } from "@/features/media/contract";

import { aboutAction, reloadAbout } from "./actions";

type State = Awaited<ReturnType<typeof ownerAbout>>;

export function AboutEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor(initial, reloadAbout, aboutAction);
  const { draft, setDraft } = editor;

  return (
    <PublicationForm
      title="Om Chalmers Sångkör"
      description="Presentationen överst på sidan Om kören. Fotot bredvid texten, delkörerna och historiken längre ned visas automatiskt."
      editor={editor}
      back={{ href: "/admin/pages/", label: "Sidor" }}
      previewHref="/admin/pages/about/preview/"
      publicLink={{ href: "/om-oss/", label: "Visa publicerad sida" }}
    >
      <AdminSection title="Rubrik">
        <Field>
          <FieldLabel htmlFor="about-heading">Sidans rubrik</FieldLabel>
          <Input
            id="about-heading"
            required
            maxLength={200}
            value={draft.heading}
            onChange={(event) =>
              setDraft({ ...draft, heading: event.target.value })
            }
          />
        </Field>
      </AdminSection>

      <RichTextEditor
        id="about-body"
        label="Presentation"
        value={draft.body}
        onChange={(body) => setDraft({ ...draft, body })}
        images={images}
        width={620}
      />
    </PublicationForm>
  );
}
