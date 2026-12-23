import { z } from "zod";

import { imageVersion } from "@/features/media/contract";
import { isPublicHref } from "@/lib/publication/contract";

/**
 * Rich text is stored as the editor's own JSON document, limited to the nodes
 * and marks below. Anything else is rejected, so the public renderer only ever
 * sees shapes it knows how to draw.
 */

export const imageLayouts = ["full", "left", "right"] as const;
export type ImageLayout = (typeof imageLayouts)[number];

export const imageLayoutLabels: Record<ImageLayout, string> = {
  full: "Hel bredd",
  left: "Vänster",
  right: "Höger",
};

export type RichMark =
  | { type: "bold" | "italic" | "underline" | "strike" }
  | { type: "link"; attrs: { href: string } };

export type RichInline =
  | { type: "text"; text: string; marks?: RichMark[] }
  | { type: "hardBreak" };

export type RichImageAttributes = {
  src: string;
  alt: string;
  caption: string;
  credit: string;
  layout: ImageLayout;
  width: number | null;
  height: number | null;
};

export type RichImage = { type: "image"; attrs: RichImageAttributes };

export type RichListItem = { type: "listItem"; content: RichBlock[] };

export type RichBlock =
  | { type: "paragraph"; content?: RichInline[] }
  | { type: "heading"; attrs: { level: 2 | 3 }; content?: RichInline[] }
  | { type: "bulletList"; content: RichListItem[] }
  | { type: "orderedList"; attrs?: { start: number }; content: RichListItem[] }
  | { type: "blockquote"; content: RichBlock[] }
  | { type: "horizontalRule" }
  | RichImage;

export type RichDocument = { type: "doc"; content: RichBlock[] };

/** A link in rich text: a public page, an https:// address, e-mail or phone. */
export function isRichTextHref(href: string) {
  if (/^mailto:[^\s@]+@[^\s@]+$/.test(href)) return true;
  if (/^tel:\+?[0-9 ()-]{3,30}$/.test(href)) return true;

  return isPublicHref(href);
}

const markSchema: z.ZodType<RichMark> = z.discriminatedUnion("type", [
  z.object({ type: z.enum(["bold", "italic", "underline", "strike"]) }),
  z.object({
    type: z.literal("link"),
    attrs: z.object({
      href: z
        .string()
        .max(2000)
        .refine(isRichTextHref, "Kontrollera länkarna i texten."),
    }),
  }),
]);

const inlineSchema: z.ZodType<RichInline> = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string().min(1).max(20000),
    marks: z.array(markSchema).max(10).optional(),
  }),
  z.object({ type: z.literal("hardBreak") }),
]);

const imageSchema = z.object({
  type: z.literal("image"),
  attrs: z.object({
    src: z
      .string()
      .refine(
        (src) => imageVersion(src) !== null,
        "Välj bilder ur bildbiblioteket.",
      ),
    alt: z.string().trim().max(1000).default(""),
    caption: z.string().trim().max(1000).default(""),
    credit: z.string().trim().max(1000).default(""),
    layout: z.enum(imageLayouts).default("full"),
    width: z.number().int().positive().nullable().default(null),
    height: z.number().int().positive().nullable().default(null),
  }),
});

const listItemSchema: z.ZodType<RichListItem> = z.lazy(() =>
  z.object({
    type: z.literal("listItem"),
    content: z.array(blockSchema).min(1),
  }),
);

const blockSchema: z.ZodType<RichBlock> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.object({
      type: z.literal("paragraph"),
      content: z.array(inlineSchema).optional(),
    }),
    z.object({
      type: z.literal("heading"),
      attrs: z.object({ level: z.union([z.literal(2), z.literal(3)]) }),
      content: z.array(inlineSchema).optional(),
    }),
    z.object({
      type: z.literal("bulletList"),
      content: z.array(listItemSchema).min(1),
    }),
    z.object({
      type: z.literal("orderedList"),
      attrs: z.object({ start: z.number().int().min(1).max(10000) }).optional(),
      content: z.array(listItemSchema).min(1),
    }),
    z.object({
      type: z.literal("blockquote"),
      content: z.array(blockSchema).min(1),
    }),
    z.object({ type: z.literal("horizontalRule") }),
    imageSchema,
  ]),
);

const maximumDocumentLength = 200_000;

export const richDocumentSchema = z
  .object({
    type: z.literal("doc"),
    content: z.array(blockSchema),
  })
  .refine(
    (document) => JSON.stringify(document).length <= maximumDocumentLength,
    "Texten är för lång.",
  );

/**
 * A rich text field. Content saved before the rich editor existed is plain
 * text, so a string is still accepted and turned into paragraphs.
 */
export function richText() {
  return z.union([
    z.string().max(20000).transform(richTextFromPlain),
    richDocumentSchema,
  ]);
}

export const emptyRichText: RichDocument = { type: "doc", content: [] };

/**
 * Turns plain text into a document: a blank line starts a new paragraph and a
 * single line break stays a line break.
 */
export function richTextFromPlain(text: string): RichDocument {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return {
    type: "doc",
    content: paragraphs.map((paragraph) => ({
      type: "paragraph",
      content: paragraph.split("\n").flatMap((line, index) => {
        const text: RichInline = { type: "text", text: line };
        return index === 0 ? [text] : [{ type: "hardBreak" }, text];
      }),
    })),
  };
}

function blockChildren(block: RichBlock | RichListItem): RichBlock[] {
  if (block.type === "blockquote" || block.type === "listItem") {
    return block.content;
  }
  if (block.type === "bulletList" || block.type === "orderedList") {
    return block.content.flatMap((item) => item.content);
  }

  return [];
}

function everyBlock(blocks: RichBlock[]): RichBlock[] {
  return blocks.flatMap((block) => [
    block,
    ...everyBlock(blockChildren(block)),
  ]);
}

/** Every image in the document, in reading order. */
export function richTextImages(document: RichDocument): RichImage[] {
  return everyBlock(document.content).filter(
    (block): block is RichImage => block.type === "image",
  );
}

/** The document's words without formatting, for summaries and search. */
export function richTextPlain(document: RichDocument) {
  return everyBlock(document.content)
    .flatMap((block) => {
      if (block.type !== "paragraph" && block.type !== "heading") return [];
      const words = (block.content ?? [])
        .map((inline) => (inline.type === "text" ? inline.text : " "))
        .join("");
      return [words.trim()];
    })
    .filter(Boolean)
    .join(" ");
}

export function isEmptyRichText(document: RichDocument) {
  const hasImage = richTextImages(document).length > 0;
  return !hasImage && richTextPlain(document) === "";
}

/** Replaces every image's attributes, for example to fill in its credit. */
export async function mapRichTextImages(
  document: RichDocument,
  update: (attrs: RichImageAttributes) => Promise<RichImageAttributes>,
): Promise<RichDocument> {
  async function mapBlock(block: RichBlock): Promise<RichBlock> {
    if (block.type === "image") {
      return { ...block, attrs: await update(block.attrs) };
    }
    if (block.type === "blockquote") {
      return { ...block, content: await mapBlocks(block.content) };
    }
    if (block.type === "bulletList" || block.type === "orderedList") {
      const content = await Promise.all(
        block.content.map(async (item) => ({
          ...item,
          content: await mapBlocks(item.content),
        })),
      );
      return { ...block, content };
    }

    return block;
  }

  function mapBlocks(blocks: RichBlock[]) {
    return Promise.all(blocks.map(mapBlock));
  }

  return { ...document, content: await mapBlocks(document.content) };
}
