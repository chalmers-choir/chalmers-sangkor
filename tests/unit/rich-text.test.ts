import { expect, test } from "bun:test";

import {
  isEmptyRichText,
  richDocumentSchema,
  richText,
  richTextFromPlain,
  richTextImages,
  richTextPlain,
} from "../../src/lib/rich-text/document";

const image = "/media/42c8ea8a-9d3d-4e69-8c91-81e01525e001/";

function linked(href: string) {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Läs",
            marks: [{ type: "link", attrs: { href } }],
          },
        ],
      },
    ],
  };
}

test("plain text saved before the rich editor becomes paragraphs and line breaks", () => {
  const document = richText().parse(
    "Första stycket\nmed radbrytning.\n\nAndra stycket.",
  );

  expect(document).toEqual({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Första stycket" },
          { type: "hardBreak" },
          { type: "text", text: "med radbrytning." },
        ],
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: "Andra stycket." }],
      },
    ],
  });
  expect(richTextFromPlain("")).toEqual({ type: "doc", content: [] });
});

test("the editor's extra attributes are dropped and missing image details filled", () => {
  const parsed = richDocumentSchema.parse({
    type: "doc",
    content: [
      {
        type: "orderedList",
        attrs: { start: 3, type: null },
        content: [
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "Konsert",
                    marks: [
                      {
                        type: "link",
                        attrs: {
                          href: "/konserter/",
                          target: "_blank",
                          rel: "noopener",
                          class: null,
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { type: "image", attrs: { src: image, layout: "left" } },
    ],
  });

  expect(parsed.content[0]).toEqual({
    type: "orderedList",
    attrs: { start: 3 },
    content: [
      {
        type: "listItem",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Konsert",
                marks: [{ type: "link", attrs: { href: "/konserter/" } }],
              },
            ],
          },
        ],
      },
    ],
  });
  expect(richTextImages(parsed)).toEqual([
    {
      type: "image",
      attrs: {
        src: image,
        alt: "",
        caption: "",
        credit: "",
        layout: "left",
        width: null,
        height: null,
      },
    },
  ]);
});

test("links go only to public pages, https, e-mail or phone", () => {
  for (const href of [
    "/konserter/",
    "https://example.com/",
    "mailto:styrelsen@example.com",
    "tel:+46 31 772 10 00",
  ]) {
    expect(richDocumentSchema.safeParse(linked(href)).success).toBe(true);
  }
  for (const href of [
    "javascript:alert(1)",
    "http://example.com/",
    "/admin/",
    "/%61dmin/",
    "//example.com/",
    "data:text/html,x",
  ]) {
    expect(richDocumentSchema.safeParse(linked(href)).success).toBe(false);
  }
});

test("only known nodes and library images are accepted", () => {
  const rejected = [
    { type: "codeBlock", content: [{ type: "text", text: "x" }] },
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "x" }],
    },
    { type: "image", attrs: { src: "https://example.com/a.jpg" } },
    { type: "image", attrs: { src: image, layout: "center" } },
    {
      type: "paragraph",
      content: [{ type: "text", text: "x", marks: [{ type: "code" }] }],
    },
  ];

  for (const block of rejected) {
    expect(
      richDocumentSchema.safeParse({ type: "doc", content: [block] }).success,
    ).toBe(false);
  }
});

test("empty documents and plain words are recognised", () => {
  const editorEmpty = richDocumentSchema.parse({
    type: "doc",
    content: [{ type: "paragraph" }],
  });
  const onlyImage = richDocumentSchema.parse({
    type: "doc",
    content: [{ type: "image", attrs: { src: image } }],
  });
  const words = richDocumentSchema.parse({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Välkommen" }],
      },
      {
        type: "blockquote",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Sjung!" }] },
        ],
      },
    ],
  });

  expect(isEmptyRichText(editorEmpty)).toBe(true);
  expect(isEmptyRichText(onlyImage)).toBe(false);
  expect(richTextPlain(words)).toBe("Välkommen Sjung!");
});
