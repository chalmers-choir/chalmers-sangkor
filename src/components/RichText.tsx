import type { ReactNode } from "react";
import Link from "next/link";

import { imageAddress, imageVersion } from "@/features/media/contract";
import { PublishedImage } from "@/features/media/PublishedImage";
import type {
  RichBlock,
  RichDocument,
  RichImage,
  RichInline,
  RichMark,
} from "@/lib/rich-text/document";

/**
 * Draws rich text from the editor. The admin editor uses the same
 * `rich-text` styles, so the owner sees the published look while writing.
 */
export function RichText({
  document,
  preview = false,
  className,
}: {
  document: RichDocument;
  /** Draws unpublished images through the owner-only address. */
  preview?: boolean;
  className?: string;
}) {
  return (
    <div className={className ? `rich-text ${className}` : "rich-text"}>
      <Blocks
        blocks={withoutTrailingSpace(document.content)}
        preview={preview}
      />
    </div>
  );
}

function isEmptyParagraph(block: RichBlock) {
  return block.type === "paragraph" && !block.content?.length;
}

/** The editor keeps an empty line at the end for typing; the page needs none. */
function withoutTrailingSpace(blocks: RichBlock[]) {
  let end = blocks.length;
  while (end > 0 && isEmptyParagraph(blocks[end - 1])) end--;

  return blocks.slice(0, end);
}

function Blocks({
  blocks,
  preview,
}: {
  blocks: RichBlock[];
  preview: boolean;
}) {
  return blocks.map((block, index) => (
    <Block key={index} block={block} preview={preview} />
  ));
}

function Block({ block, preview }: { block: RichBlock; preview: boolean }) {
  switch (block.type) {
    case "paragraph":
      // An empty line in the editor keeps its height on the page too.
      return (
        <p>
          {block.content?.length ? <Inlines content={block.content} /> : <br />}
        </p>
      );
    case "heading": {
      const Heading = block.attrs.level === 2 ? "h2" : "h3";
      return (
        <Heading>
          <Inlines content={block.content} />
        </Heading>
      );
    }
    case "bulletList":
      return (
        <ul>
          {block.content.map((item, index) => (
            <li key={index}>
              <Blocks blocks={item.content} preview={preview} />
            </li>
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol start={block.attrs?.start}>
          {block.content.map((item, index) => (
            <li key={index}>
              <Blocks blocks={item.content} preview={preview} />
            </li>
          ))}
        </ol>
      );
    case "blockquote":
      return (
        <blockquote>
          <Blocks blocks={block.content} preview={preview} />
        </blockquote>
      );
    case "horizontalRule":
      return <hr />;
    case "image":
      return <Figure image={block} preview={preview} />;
  }
}

const imageSizes = {
  full: "(max-width: 800px) calc(100vw - 40px), 820px",
  left: "(max-width: 640px) calc(100vw - 40px), 360px",
  right: "(max-width: 640px) calc(100vw - 40px), 360px",
};

function Figure({ image, preview }: { image: RichImage; preview: boolean }) {
  const { src, alt, caption, credit, layout, width, height } = image.attrs;
  const id = imageVersion(src);
  const address = preview && id ? imageAddress(id, true) : src;
  const captionText = [caption, credit && `Foto: ${credit}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <figure className={`rich-figure rich-figure-${layout}`}>
      <PublishedImage
        src={address}
        alt={alt}
        width={width ?? 1200}
        height={height ?? 800}
        sizes={imageSizes[layout]}
      />
      {captionText && <figcaption>{captionText}</figcaption>}
    </figure>
  );
}

function Inlines({ content = [] }: { content?: RichInline[] }) {
  return content.map((inline, index) => {
    if (inline.type === "hardBreak") return <br key={index} />;

    return (
      <Marked key={index} marks={inline.marks ?? []}>
        {inline.text}
      </Marked>
    );
  });
}

function Marked({
  marks,
  children,
}: {
  marks: RichMark[];
  children: ReactNode;
}) {
  return marks.reduceRight<ReactNode>((inner, mark) => {
    switch (mark.type) {
      case "bold":
        return <strong>{inner}</strong>;
      case "italic":
        return <em>{inner}</em>;
      case "underline":
        return <u>{inner}</u>;
      case "strike":
        return <s>{inner}</s>;
      case "link":
        return <RichLink href={mark.attrs.href}>{inner}</RichLink>;
    }
  }, children);
}

function RichLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("/")) return <Link href={href}>{children}</Link>;

  return <a href={href}>{children}</a>;
}
