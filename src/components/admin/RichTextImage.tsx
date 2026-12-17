"use client";

import { useState } from "react";
import { mergeAttributes, Node } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import {
  PanelLeft,
  PanelRight,
  Pencil,
  RectangleHorizontal,
  Trash2,
} from "lucide-react";

import { AdminLink } from "@/components/admin/AdminLink";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  imageAddress,
  imageVersion,
  type LibraryImage,
} from "@/features/media/contract";
import {
  imageLayoutLabels,
  imageLayouts,
  type ImageLayout,
  type RichImageAttributes,
} from "@/lib/rich-text/document";

const layoutIcons = {
  left: PanelLeft,
  full: RectangleHorizontal,
  right: PanelRight,
};

/** Shows a library image through the owner-only address, published or not. */
function previewAddress(src: string) {
  const id = imageVersion(src);
  return id ? imageAddress(id, true) : src;
}

/**
 * A library image in rich text. Only images from the library can be added,
 * so pasted images from other sites are dropped.
 */
export const RichTextImageNode = Node.create<{ images: LibraryImage[] }>({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,

  addOptions() {
    return { images: [] };
  },

  addAttributes() {
    const number = (name: string) => ({
      default: null,
      parseHTML: (element: HTMLElement) =>
        Number(element.getAttribute(name)) || null,
    });

    return {
      src: { default: "" },
      alt: { default: "" },
      caption: { default: "" },
      credit: { default: "" },
      layout: { default: "full" },
      width: number("width"),
      height: number("height"),
    };
  },

  // Lets images survive copy and paste inside the editor.
  parseHTML() {
    return [{ tag: "figure[data-rich-image]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes({ "data-rich-image": "" }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(RichTextImageView);
  },
});

function RichTextImageView({
  node,
  selected,
  editor,
  extension,
  updateAttributes,
  deleteNode,
}: ReactNodeViewProps) {
  const [editing, setEditing] = useState(false);
  const attrs = node.attrs as RichImageAttributes;
  const caption = [attrs.caption, attrs.credit && `Foto: ${attrs.credit}`]
    .filter(Boolean)
    .join(" · ");
  const showControls = selected && editor.isEditable;

  return (
    <NodeViewWrapper
      as="figure"
      data-drag-handle
      className={`rich-figure rich-figure-${attrs.layout} relative cursor-grab ${
        selected ? "outline-2 outline-offset-4 outline-[#476fc4]" : ""
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- owner-only preview of a library image */}
      <img
        src={previewAddress(attrs.src)}
        alt={attrs.alt}
        width={attrs.width ?? undefined}
        height={attrs.height ?? undefined}
        draggable={false}
      />
      {caption && <figcaption>{caption}</figcaption>}

      {showControls && (
        <div
          contentEditable={false}
          className="absolute top-2 left-2 flex flex-wrap gap-1 rounded-lg bg-white p-1 shadow-md ring-1 ring-black/10"
        >
          <LayoutButtons
            value={attrs.layout}
            onChange={(layout) => updateAttributes({ layout })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Redigera bild"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Ta bort bild"
            onClick={deleteNode}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      )}

      <RichTextImageDialog
        open={editing}
        onOpenChange={setEditing}
        images={extension.options.images}
        initial={attrs}
        onConfirm={(next) => {
          updateAttributes(next);
          setEditing(false);
        }}
        onClosed={() => editor.commands.focus()}
      />
    </NodeViewWrapper>
  );
}

function LayoutButtons({
  value,
  onChange,
}: {
  value: ImageLayout;
  onChange: (layout: ImageLayout) => void;
}) {
  return (["left", "full", "right"] as const).map((layout) => {
    const Icon = layoutIcons[layout];
    return (
      <Button
        key={layout}
        type="button"
        variant={value === layout ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label={`Placering: ${imageLayoutLabels[layout]}`}
        aria-pressed={value === layout}
        title={imageLayoutLabels[layout]}
        onClick={() => onChange(layout)}
      >
        <Icon aria-hidden="true" />
      </Button>
    );
  });
}

/**
 * Chooses a library image and how it sits in the text. Used both to add an
 * image and to change one that is already in the text.
 */
export function RichTextImageDialog({
  open,
  onOpenChange,
  images,
  initial,
  onConfirm,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: LibraryImage[];
  initial?: RichImageAttributes;
  onConfirm: (attrs: RichImageAttributes) => void;
  /**
   * Runs once the dialog has closed and released focus, so the text can take
   * focus back. While the dialog is open it keeps focus to itself.
   */
  onClosed: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) onClosed();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        finalFocus={false}
      >
        {open && (
          <ImageChoice
            images={images.filter((image) => !image.deletionPending)}
            initial={initial}
            onConfirm={onConfirm}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ImageChoice({
  images,
  initial,
  onConfirm,
  onCancel,
}: {
  images: LibraryImage[];
  initial?: RichImageAttributes;
  onConfirm: (attrs: RichImageAttributes) => void;
  onCancel: () => void;
}) {
  const [chosen, setChosen] = useState(
    images.find((image) => imageAddress(image.id) === initial?.src) ?? null,
  );
  const [layout, setLayout] = useState<ImageLayout>(initial?.layout ?? "full");
  const [alt, setAlt] = useState(initial?.alt ?? "");
  const [caption, setCaption] = useState(initial?.caption ?? "");

  function choose(image: LibraryImage) {
    // A new image brings its own description unless the owner wrote one.
    if (!alt || alt === chosen?.alt) setAlt(image.alt);
    setChosen(image);
  }

  function confirm() {
    if (!chosen) return;
    onConfirm({
      src: imageAddress(chosen.id),
      alt: alt.trim() || chosen.alt,
      caption: caption.trim(),
      credit: chosen.credit,
      layout,
      width: chosen.width,
      height: chosen.height,
    });
  }

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle>
          {initial ? "Redigera bild" : "Lägg till bild"}
        </DialogTitle>
        <DialogDescription>
          Välj en bild ur bildbiblioteket och var den ska stå i texten.
        </DialogDescription>
      </DialogHeader>

      {images.length ? (
        <div
          role="radiogroup"
          aria-label="Bild"
          className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4"
        >
          {images.map((image) => {
            const active = chosen?.id === image.id;
            return (
              <button
                key={image.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={image.alt}
                onClick={() => choose(image)}
                className={`overflow-hidden rounded-lg ring-offset-2 focus-visible:outline-2 ${
                  active ? "ring-3 ring-[#476fc4]" : "ring-1 ring-black/10"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- owner-only thumbnail */}
                <img
                  src={imageAddress(image.id, true)}
                  alt=""
                  loading="lazy"
                  className="aspect-4/3 w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-muted-foreground">Bildbiblioteket är tomt.</p>
      )}
      <p className="text-xs text-muted-foreground">
        Saknas bilden?{" "}
        <AdminLink href="/admin/images/" target="_blank">
          Ladda upp den i bildbiblioteket
        </AdminLink>{" "}
        och öppna den här rutan igen.
      </p>

      <Field>
        <FieldLabel>Placering</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {imageLayouts.map((option) => {
            const Icon = layoutIcons[option];
            return (
              <Button
                key={option}
                type="button"
                variant={layout === option ? "default" : "outline"}
                aria-pressed={layout === option}
                onClick={() => setLayout(option)}
              >
                <Icon aria-hidden="true" />
                {imageLayoutLabels[option]}
              </Button>
            );
          })}
        </div>
        <FieldDescription>
          Till vänster eller höger flyter texten runt bilden. På mobilen visas
          bilden alltid i hel bredd.
        </FieldDescription>
      </Field>

      <Field>
        <FieldLabel htmlFor="rich-image-alt">
          Bildbeskrivning (alt-text)
        </FieldLabel>
        <Input
          id="rich-image-alt"
          maxLength={1000}
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
        <FieldDescription>
          Läses upp för den som inte ser bilden.
        </FieldDescription>
      </Field>

      <Field>
        <FieldLabel htmlFor="rich-image-caption">
          Bildtext · valfritt
        </FieldLabel>
        <Input
          id="rich-image-caption"
          maxLength={1000}
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
        />
        <FieldDescription>
          Fotografen från bildbiblioteket visas automatiskt efter bildtexten.
        </FieldDescription>
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Avbryt
        </Button>
        <Button type="button" disabled={!chosen} onClick={confirm}>
          {initial ? "Spara bild" : "Lägg till"}
        </Button>
      </DialogFooter>
    </div>
  );
}
