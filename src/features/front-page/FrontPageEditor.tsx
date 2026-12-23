"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";

import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { imageAddress, type LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

import { frontPageAction, reloadFrontPage } from "./actions";
import { sectionLabels, type FrontPageContent } from "./contract";
import type { ownerFrontPage } from "./server";
import {
  groups,
  FrontPageHeroImage,
  FrontPageEditorPreview,
  type PageSelection,
} from "./FrontPageEditorPreview";

type Fields = {
  draft: FrontPageContent;
  images: LibraryImage[];
  onChange: (draft: FrontPageContent) => void;
};
type PreviewSettings = {
  mobile: boolean;
  onMobileChange: (mobile: boolean) => void;
};
type State = Awaited<ReturnType<typeof ownerFrontPage>>;

export function FrontPageEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor(
    initial,
    reloadFrontPage,
    frontPageAction,
  );
  const [mobile, setMobile] = useState(false);
  return (
    <PublicationForm title="Redigera startsidan" editor={editor}>
      <PageEditor
        draft={editor.draft}
        onChange={editor.setDraft}
        images={images}
        mobile={mobile}
        onMobileChange={setMobile}
      />
    </PublicationForm>
  );
}

function PageEditor({
  mobile,
  onMobileChange,
  ...fields
}: Fields & PreviewSettings) {
  const [group, setGroup] = useState<PageSelection | null>(null);

  return (
    <div className="min-w-0">
      <FrontPageEditorPreview
        draft={fields.draft}
        mobile={mobile}
        onMobileChange={onMobileChange}
        active={group ?? undefined}
        onSelect={setGroup}
        sectionEditor={
          <div className="p-4 sm:p-5">
            <SectionFields draft={fields.draft} onChange={fields.onChange} />
          </div>
        }
      />
      <Dialog
        open={group !== null}
        onOpenChange={(open) => {
          if (!open) setGroup(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pr-8">
            <DialogTitle>
              {group === "title"
                ? "Rubrik"
                : group === "description"
                  ? "Inledningstext"
                  : group === "primary"
                    ? "Första knappen"
                    : group === "secondary"
                      ? "Andra knappen"
                      : group && groups[group]}
            </DialogTitle>
            <DialogDescription>
              Ändringarna visas direkt på sidan.
            </DialogDescription>
          </DialogHeader>
          {group &&
            (group === "title" || group === "description" ? (
              <TextField {...fields} field={group} />
            ) : group === "primary" || group === "secondary" ? (
              <LinkFields {...fields} link={group} />
            ) : (
              <ImageFields {...fields} showImage />
            ))}
          <DialogClose
            render={<Button type="button" className="justify-self-end" />}
          >
            Klart
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TextField({
  draft,
  onChange,
  field,
}: Fields & { field: "title" | "description" }) {
  const id = useId();
  const title = field === "title";
  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {title ? "Rubrik" : "Inledningstext"}
      </FieldLabel>
      <Textarea
        id={id}
        rows={title ? 3 : 4}
        maxLength={title ? 250 : 2000}
        value={draft[field]}
        onChange={(event) =>
          onChange({ ...draft, [field]: event.target.value })
        }
      />
    </Field>
  );
}

function LinkFields({
  draft,
  onChange,
  link,
}: Fields & { link: "primary" | "secondary" }) {
  const id = useId();

  return (
    <div className="space-y-3">
      <Field>
        <FieldLabel htmlFor={`${id}-label`}>Knapptext</FieldLabel>
        <Input
          id={`${id}-label`}
          value={draft[link].label}
          maxLength={100}
          onChange={(event) =>
            onChange({
              ...draft,
              [link]: { ...draft[link], label: event.target.value },
            })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-href`}>Länkadress</FieldLabel>
        <Input
          id={`${id}-href`}
          value={draft[link].href}
          maxLength={2000}
          onChange={(event) =>
            onChange({
              ...draft,
              [link]: { ...draft[link], href: event.target.value },
            })
          }
        />
      </Field>
    </div>
  );
}

function ImageFields({
  draft,
  images,
  onChange,
  showImage,
}: Fields & { showImage?: boolean }) {
  const id = useId();

  function chooseImage(address: string) {
    const image = images.find((image) => imageAddress(image.id) === address);
    if (!image) return;

    onChange({
      ...draft,
      image: address,
      alt: image.alt,
      credit: image.credit,
    });
  }

  return (
    <div className="space-y-3">
      <ImageSelect
        id={`${id}-image`}
        label="Bild i biblioteket"
        value={draft.image}
        onChange={chooseImage}
        images={images}
      />
      {showImage && (
        <FrontPageHeroImage
          draft={draft}
          className="aspect-[4/3] max-w-52 rounded-lg"
        />
      )}
      {(
        [
          ["x", "Fokus i sidled"],
          ["y", "Fokus i höjdled"],
        ] as const
      ).map(([axis, label]) => (
        <Field key={axis} className="gap-1">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={`${id}-${axis}`}>{label}</FieldLabel>
            <output
              htmlFor={`${id}-${axis}`}
              className="text-xs tabular-nums text-muted-foreground"
            >
              {draft.focal[axis]} %
            </output>
          </div>
          <input
            className="w-full accent-[#293e31]"
            id={`${id}-${axis}`}
            type="range"
            min="0"
            max="100"
            value={draft.focal[axis]}
            onChange={(event) =>
              onChange({
                ...draft,
                focal: { ...draft.focal, [axis]: Number(event.target.value) },
              })
            }
          />
        </Field>
      ))}
    </div>
  );
}

function SectionFields({
  draft,
  onChange,
}: Pick<Fields, "draft" | "onChange">) {
  function move(index: number, offset: number) {
    const sections = [...draft.sections];
    const other = index + offset;
    [sections[index], sections[other]] = [sections[other], sections[index]];
    onChange({ ...draft, sections });
  }

  function toggle(id: string) {
    onChange({
      ...draft,
      sections: draft.sections.map((section) =>
        section.id === id ? { ...section, visible: !section.visible } : section,
      ),
    });
  }

  return (
    <>
      <ol className="divide-y rounded-lg border">
        {draft.sections.map(({ id, visible }, index) => {
          const label = sectionLabels[id];
          const name = label.toLocaleLowerCase("sv-SE");

          return (
            <li
              key={id}
              className="flex items-center justify-between gap-1 px-2 py-1.5"
            >
              <span className="min-w-0 pl-1.5">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">
                  {visible ? "Synligt" : "Dolt"}
                </span>
              </span>
              <div className="flex gap-0.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  aria-label={`${visible ? "Dölj" : "Visa"} ${name}`}
                  aria-pressed={visible}
                  onClick={() => toggle(id)}
                >
                  {visible ? (
                    <Eye aria-hidden="true" />
                  ) : (
                    <EyeOff aria-hidden="true" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  aria-label={`Flytta ${name} uppåt`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  aria-label={`Flytta ${name} nedåt`}
                  disabled={index === draft.sections.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
