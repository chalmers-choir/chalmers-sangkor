"use client";

import Image from "next/image";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";

import { EditDialogCard } from "@/components/admin/EditDialogCard";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  sectionLabels,
  type FrontPageContent,
} from "@/features/front-page/contract";
import { HomeHero } from "@/features/front-page/HomeHero";
import type { ownerFrontPage } from "@/features/front-page/server";
import { imageAddress, type LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

import { frontPageAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerFrontPage>>;

function previewAddress(address: string) {
  return address.replace("/media/", "/api/admin/media/");
}

export function FrontPageEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor(
    initial,
    "/api/admin/front-page/",
    frontPageAction,
  );
  const { draft, setDraft, pending } = editor;

  function move(index: number, offset: number) {
    const sections = [...draft.sections];
    const other = index + offset;
    [sections[index], sections[other]] = [sections[other], sections[index]];
    setDraft({ ...draft, sections });
  }

  function toggle(id: string) {
    setDraft({
      ...draft,
      sections: draft.sections.map((section) =>
        section.id === id ? { ...section, visible: !section.visible } : section,
      ),
    });
  }

  return (
    <PublicationForm
      title="Redigera startsidan"
      editor={editor}
      previewHref="/admin/front-page/preview/"
    >
      <EditDialogCard
        title="inledning"
        value={draft}
        onChange={setDraft}
        disabled={pending}
        summary={<p className="whitespace-pre-line">{draft.title}</p>}
      >
        {(editing, setEditing) => (
          <HeroFields
            editing={editing}
            setEditing={setEditing}
            images={images}
          />
        )}
      </EditDialogCard>

      <div
        className="front-page-hero-preview overflow-hidden rounded-xl"
        aria-label="Förhandsvisning av inledningen"
        onClickCapture={(event) => event.preventDefault()}
      >
        <HomeHero
          content={draft}
          image={
            <Image
              unoptimized
              src={previewAddress(draft.image)}
              alt={draft.alt}
              fill
              sizes="(max-width: 800px) 100vw, 55vw"
              style={{ objectPosition: `${draft.focal.x}% ${draft.focal.y}%` }}
            />
          }
        />
      </div>

      <FieldSet>
        <FieldLegend>Avsnitt under inledningen</FieldLegend>
        <FieldDescription>
          Konserter visar automatiskt alla kommande publicerade konserter, med
          nästa konsert först. Rekrytering visar även information när ansökan är
          stängd.
        </FieldDescription>
        <div className="space-y-2">
          {draft.sections.map((section, index) => {
            const label = sectionLabels[section.id];
            const name = label.toLocaleLowerCase("sv-SE");

            return (
              <Card
                key={section.id}
                size="sm"
                className="flex-row items-center justify-between px-4"
              >
                <h2
                  className={
                    section.visible
                      ? "text-base"
                      : "text-base text-muted-foreground line-through"
                  }
                >
                  {label}
                </h2>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    aria-label={`${section.visible ? "Dölj" : "Visa"} ${name}`}
                    aria-pressed={section.visible}
                    onClick={() => toggle(section.id)}
                  >
                    {section.visible ? (
                      <Eye aria-hidden="true" />
                    ) : (
                      <EyeOff aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Flytta ${name} uppåt`}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    disabled={index === draft.sections.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Flytta ${name} nedåt`}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </FieldSet>
    </PublicationForm>
  );
}

function HeroFields({
  editing,
  setEditing,
  images,
}: {
  editing: FrontPageContent;
  setEditing: (value: FrontPageContent) => void;
  images: LibraryImage[];
}) {
  function chooseImage(address: string) {
    const image = images.find((image) => imageAddress(image.id) === address);
    if (!image) return;

    // Alt text and credit come from the library; the server re-checks them.
    setEditing({
      ...editing,
      image: address,
      alt: image.alt,
      credit: image.credit,
    });
  }

  function setFocal(axis: "x" | "y", value: number) {
    setEditing({ ...editing, focal: { ...editing.focal, [axis]: value } });
  }

  return (
    <>
      <Field>
        <FieldLabel htmlFor="hero-title">Rubrik</FieldLabel>
        <Textarea
          id="hero-title"
          required
          maxLength={250}
          rows={3}
          value={editing.title}
          onChange={(e) => setEditing({ ...editing, title: e.target.value })}
        />
        <FieldDescription>
          En radbrytning i texten ger en ny rad i rubriken.
        </FieldDescription>
      </Field>

      <Field>
        <FieldLabel htmlFor="hero-description">Inledningstext</FieldLabel>
        <Textarea
          id="hero-description"
          required
          maxLength={2000}
          value={editing.description}
          onChange={(e) =>
            setEditing({ ...editing, description: e.target.value })
          }
        />
      </Field>

      <ImageSelect
        id="hero-image"
        label="Huvudbild"
        value={editing.image}
        onChange={chooseImage}
        images={images}
      />
      <Image
        unoptimized
        className="aspect-3/2 w-full rounded-lg object-cover"
        src={previewAddress(editing.image)}
        alt={editing.alt}
        width={900}
        height={600}
        style={{ objectPosition: `${editing.focal.x}% ${editing.focal.y}%` }}
      />
      {editing.credit && (
        <p className="text-sm text-muted-foreground">Foto: {editing.credit}</p>
      )}

      <details className="space-y-3 text-sm">
        <summary className="cursor-pointer font-medium">
          Justera bildutsnitt (valfritt)
        </summary>
        {(
          [
            ["x", "Bildens fokus i sidled"],
            ["y", "Bildens fokus i höjdled"],
          ] as const
        ).map(([axis, label]) => (
          <Field key={axis}>
            <FieldLabel htmlFor={`hero-focal-${axis}`}>{label}</FieldLabel>
            <input
              id={`hero-focal-${axis}`}
              type="range"
              min="0"
              max="100"
              className="w-full accent-primary"
              value={editing.focal[axis]}
              onChange={(e) => setFocal(axis, Number(e.target.value))}
            />
          </Field>
        ))}
      </details>

      {(["primary", "secondary"] as const).map((key, index) => (
        <div key={key} className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`hero-${key}-label`}>
              Knapp {index + 1} · text
            </FieldLabel>
            <Input
              id={`hero-${key}-label`}
              required
              maxLength={100}
              value={editing[key].label}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  [key]: { ...editing[key], label: e.target.value },
                })
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`hero-${key}-href`}>
              Knapp {index + 1} · länk
            </FieldLabel>
            <Input
              id={`hero-${key}-href`}
              required
              maxLength={2000}
              value={editing[key].href}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  [key]: { ...editing[key], href: e.target.value },
                })
              }
            />
          </Field>
        </div>
      ))}
      <FieldDescription>
        Länka till en sida på webbplatsen med / eller till en HTTPS-adress.
      </FieldDescription>
    </>
  );
}
