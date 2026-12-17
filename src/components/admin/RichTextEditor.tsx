"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import { Selection } from "@tiptap/pm/state";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import {
  RichTextImageDialog,
  RichTextImageNode,
} from "@/components/admin/RichTextImage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { LibraryImage } from "@/features/media/contract";
import {
  isRichTextHref,
  richDocumentSchema,
  type RichDocument,
  type RichImageAttributes,
} from "@/lib/rich-text/document";

/**
 * Writes rich text with the public site's own `rich-text` styles, so the text
 * looks here as it will on the page. Markdown typed or pasted is formatted.
 */
export function RichTextEditor({
  id,
  label,
  description,
  value,
  onChange,
  images,
  placeholder = "Börja skriva …",
  width = 760,
  accent,
}: {
  id: string;
  label: string;
  description?: string;
  value: RichDocument;
  onChange: (value: RichDocument) => void;
  images: LibraryImage[];
  placeholder?: string;
  /** The width of the text column on the public page, in pixels. */
  width?: number;
  /** The page's accent color, for quotes and links. */
  accent?: string;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const emitted = useRef<JSONContent>(value);
  const chosenImage = useRef<RichImageAttributes | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    content: value,
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          isAllowedUri: (url) => isRichTextHref(url),
        },
      }),
      Placeholder.configure({ placeholder }),
      Markdown,
      RichTextImageNode.configure({ images }),
    ],
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        class:
          "rich-text min-h-48 outline-none [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-[#9a9ca1] [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
      },
      handleKeyDown(_view, event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "k") {
          setLinkOpen(true);
          return true;
        }
        return false;
      },
      handlePaste(_view, event) {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const html = event.clipboardData?.getData("text/html");
        if (html || !editor?.markdown || !looksLikeMarkdown(text)) return false;

        const content = editor.markdown.parse(withSiteHeadings(text));
        editor.commands.insertContent(content.content ?? []);
        return true;
      },
    },
    onUpdate({ editor }) {
      // ProseMirror's attribute objects have no prototype, which Server
      // Actions cannot send. A JSON round trip makes them plain objects.
      const document = JSON.parse(JSON.stringify(editor.getJSON()));
      emitted.current = document;
      onChange(document);
    },
  });

  // Follow drafts replaced from outside, such as a reloaded version. The saved
  // draft drops editor-only attributes, so compare both in their saved form.
  useEffect(() => {
    if (!editor) return;
    if (normalized(value) === normalized(emitted.current)) return;

    emitted.current = value;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  return (
    <Field>
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div className="overflow-clip rounded-xl border border-[#dcdde0] bg-white focus-within:border-[#476fc4] focus-within:ring-3 focus-within:ring-[#476fc4]/20">
        {editor && (
          <Toolbar
            editor={editor}
            onLink={() => setLinkOpen(true)}
            onImage={() => setImageOpen(true)}
          />
        )}
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <div
            className="mx-auto"
            style={
              {
                maxWidth: width,
                ...(accent ? { "--rich-accent": accent } : {}),
              } as CSSProperties
            }
          >
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>
      {description && <FieldDescription>{description}</FieldDescription>}

      {editor && (
        <>
          <LinkDialog
            open={linkOpen}
            onOpenChange={setLinkOpen}
            editor={editor}
          />
          <RichTextImageDialog
            open={imageOpen}
            onOpenChange={setImageOpen}
            images={images}
            onConfirm={(attrs) => {
              chosenImage.current = attrs;
              setImageOpen(false);
            }}
            onClosed={() => {
              insertImage(editor, chosenImage.current);
              chosenImage.current = null;
            }}
          />
        </>
      )}
    </Field>
  );
}

/** Adds an image at the cursor and leaves the cursor on the line after it. */
function insertImage(editor: Editor, attrs: RichImageAttributes | null) {
  if (!attrs) {
    editor.commands.focus();
    return;
  }

  editor.chain().focus().insertContent({ type: "image", attrs }).run();
  editor
    .chain()
    .command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(tr.selection.to), 1));
      return true;
    })
    .run();
}

function normalized(document: JSONContent) {
  const parsed = richDocumentSchema.safeParse(document);
  return JSON.stringify(parsed.success ? parsed.data : document);
}

function looksLikeMarkdown(text: string) {
  return /(^|\n)(#{1,6} |[-*+] |\d+\. |> )|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\)/.test(
    text,
  );
}

/**
 * Pages already have a title, so Markdown's top headings become the editor's
 * Rubrik and the deeper ones its Underrubrik.
 */
function withSiteHeadings(markdown: string) {
  return markdown.replace(/^#{1,6}(?= )/gm, (hashes) =>
    hashes.length <= 2 ? "##" : "###",
  );
}

type BlockStyle = "paragraph" | "h2" | "h3";

function Toolbar({
  editor,
  onLink,
  onImage,
}: {
  editor: Editor;
  onLink: () => void;
  onImage: () => void;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      block: (editor.isActive("heading", { level: 2 })
        ? "h2"
        : editor.isActive("heading", { level: 3 })
          ? "h3"
          : "paragraph") as BlockStyle,
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      link: editor.isActive("link"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      blockquote: editor.isActive("blockquote"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  function setBlock(style: BlockStyle) {
    const chain = editor.chain().focus();
    if (style === "paragraph") chain.setParagraph().run();
    if (style === "h2") chain.setHeading({ level: 2 }).run();
    if (style === "h3") chain.setHeading({ level: 3 }).run();
  }

  return (
    <div
      role="toolbar"
      aria-label="Textformat"
      className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-[#e5e6e8] bg-[#fafafa]/95 px-2 py-1.5 backdrop-blur"
    >
      <NativeSelect
        size="sm"
        aria-label="Textstil"
        value={state.block}
        onChange={(event) => setBlock(event.target.value as BlockStyle)}
      >
        <NativeSelectOption value="paragraph">Brödtext</NativeSelectOption>
        <NativeSelectOption value="h2">Rubrik</NativeSelectOption>
        <NativeSelectOption value="h3">Underrubrik</NativeSelectOption>
      </NativeSelect>
      <Divider />
      <Tool
        icon={Bold}
        label="Fetstil (⌘B)"
        active={state.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <Tool
        icon={Italic}
        label="Kursiv (⌘I)"
        active={state.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <Tool
        icon={Underline}
        label="Understruken (⌘U)"
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      />
      <Tool
        icon={Strikethrough}
        label="Genomstruken"
        active={state.strike}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      />
      <Tool
        icon={Link2}
        label="Länk (⌘K)"
        active={state.link}
        onClick={onLink}
      />
      <Divider />
      <Tool
        icon={List}
        label="Punktlista"
        active={state.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <Tool
        icon={ListOrdered}
        label="Numrerad lista"
        active={state.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      />
      <Tool
        icon={Quote}
        label="Citat"
        active={state.blockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />
      <Tool
        icon={Minus}
        label="Avdelare"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      />
      <Divider />
      <Button type="button" variant="ghost" size="sm" onClick={onImage}>
        <ImagePlus aria-hidden="true" />
        Bild
      </Button>
      <span className="ml-auto flex">
        <Tool
          icon={Undo2}
          label="Ångra (⌘Z)"
          disabled={!state.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <Tool
          icon={Redo2}
          label="Gör om (⇧⌘Z)"
          disabled={!state.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </span>
    </div>
  );
}

function Tool({
  icon: Icon,
  label,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      // Keeps the cursor in the text, so formatting applies where it was.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-[#dcdde0]" aria-hidden="true" />;
}

/** Accepts what people usually type: a domain, an e-mail or a site path. */
function completeHref(input: string) {
  const href = input.trim();
  if (!href || /^(https?:|mailto:|tel:|\/)/.test(href)) return href;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(href)) return `mailto:${href}`;

  return `https://${href}`;
}

function LinkDialog({
  open,
  onOpenChange,
  editor,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editor: Editor;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) editor.commands.focus();
      }}
    >
      <DialogContent className="sm:max-w-md" finalFocus={false}>
        {open && (
          <LinkForm
            initial={editor.getAttributes("link").href ?? ""}
            hasLink={editor.isActive("link")}
            onSave={(href) => {
              editor.chain().extendMarkRange("link").setLink({ href }).run();
              onOpenChange(false);
            }}
            onRemove={() => {
              editor.chain().extendMarkRange("link").unsetLink().run();
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinkForm({
  initial,
  hasLink,
  onSave,
  onRemove,
  onCancel,
}: {
  initial: string;
  hasLink: boolean;
  onSave: (href: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const [input, setInput] = useState(initial);
  const [error, setError] = useState("");

  function save() {
    const href = completeHref(input);
    if (!isRichTextHref(href)) {
      setError(
        "Skriv en sökväg på webbplatsen som /konserter/, en https-adress eller en e-postadress.",
      );
      return;
    }
    onSave(href);
  }

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle>{hasLink ? "Ändra länk" : "Lägg till länk"}</DialogTitle>
        <DialogDescription>
          Markera text först för att göra den till en länk.
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={Boolean(error)}>
        <label htmlFor="rich-link" className="text-sm font-medium">
          Länkadress
        </label>
        <Input
          id="rich-link"
          autoFocus
          value={input}
          placeholder="/sok-till-koren/ eller https://…"
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setInput(event.target.value);
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            save();
          }}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <DialogFooter>
        {hasLink && (
          <Button
            type="button"
            variant="outline"
            className="sm:mr-auto"
            onClick={onRemove}
          >
            Ta bort länk
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onCancel}>
          Avbryt
        </Button>
        <Button type="button" onClick={save}>
          Spara länk
        </Button>
      </DialogFooter>
    </div>
  );
}
