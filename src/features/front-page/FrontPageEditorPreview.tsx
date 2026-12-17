"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight, Monitor, Pencil, Smartphone } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  sectionLabels,
  type FrontPageContent,
  type SectionId,
} from "./contract";

export const groups = {
  text: "Rubrik och text",
  image: "Huvudbild",
  links: "Knappar",
  sections: "Sidans avsnitt",
};

export type Group = keyof typeof groups;
export type PageSelection =
  | Exclude<Group, "links" | "text" | "sections">
  | "title"
  | "description"
  | "primary"
  | "secondary";

const selectionLabels: Record<PageSelection, string> = {
  title: "Rubrik",
  description: "Inledningstext",
  image: groups.image,
  primary: "Första knappen",
  secondary: "Andra knappen",
};

const sectionHeadings: Record<SectionId, string> = {
  announcements: "Just nu i kören. Visas när det finns publicerade sidor.",
  concerts: "Kommande konserter",
  choirs: "Tre klanger. Samma hjärta.",
  recruitment: "Sjung med oss",
  booking: "Låt sången bli en del av ditt evenemang.",
};

export function FrontPageHeroImage({
  draft,
  className,
}: {
  draft: FrontPageContent;
  className?: string;
}) {
  return (
    <Image
      unoptimized
      src={draft.image.replace("/media/", "/api/admin/media/")}
      alt={draft.alt}
      width={900}
      height={600}
      className={cn("w-full object-cover", className)}
      style={{ objectPosition: `${draft.focal.x}% ${draft.focal.y}%` }}
    />
  );
}

export function FrontPageEditorPreview({
  draft,
  mobile,
  onMobileChange,
  active,
  onSelect,
  sectionEditor,
}: {
  draft: FrontPageContent;
  mobile: boolean;
  onMobileChange: (mobile: boolean) => void;
  active?: PageSelection;
  onSelect?: (group: PageSelection) => void;
  sectionEditor?: ReactNode;
}) {
  function block(group: PageSelection, content: ReactNode) {
    if (!onSelect) return content;

    return (
      <div className="group relative min-w-0">
        {content}
        <button
          type="button"
          aria-label={`Redigera ${selectionLabels[group].toLocaleLowerCase("sv-SE")}`}
          aria-pressed={active === group}
          onClick={() => onSelect(group)}
          className="absolute -inset-1 flex items-start justify-end rounded-md border-2 border-transparent p-1.5 hover:border-sky-400 focus-visible:border-sky-400 focus-visible:outline-none aria-pressed:border-sky-400"
        >
          <span className="rounded-sm bg-sky-200 p-1 text-sky-950 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-has-aria-pressed:opacity-100">
            <Pencil className="size-3" aria-hidden="true" />
          </span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Förhandsvisning av startsidan"
      className={cn(
        "flex min-h-0 min-w-0 flex-col",
        !onSelect &&
          "max-h-[min(36rem,68dvh)] overflow-hidden rounded-xl border bg-[#eef0ec]",
      )}
    >
      <header
        className={cn(
          "flex flex-wrap items-center gap-2",
          onSelect
            ? "mb-3 justify-end"
            : "justify-between border-b bg-white px-3 py-2.5 sm:px-4",
        )}
      >
        {!onSelect && (
          <span className="text-sm font-semibold">Förhandsvisning live</span>
        )}
        <div
          role="group"
          aria-label="Skärmstorlek"
          className="flex gap-0.5 rounded-lg bg-muted p-0.5"
        >
          <Button
            type="button"
            size="icon-sm"
            variant={mobile ? "ghost" : "outline"}
            aria-label="Dator"
            aria-pressed={!mobile}
            onClick={() => onMobileChange(false)}
          >
            <Monitor aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={mobile ? "outline" : "ghost"}
            aria-label="Mobil"
            aria-pressed={mobile}
            onClick={() => onMobileChange(true)}
          >
            <Smartphone aria-hidden="true" />
          </Button>
        </div>
      </header>
      <div className={cn(!onSelect && "min-h-0 overflow-auto p-2.5 sm:p-3")}>
        <div
          className={cn(
            "@container mx-auto overflow-hidden bg-white",
            !onSelect && "rounded-lg shadow-sm",
            mobile && "max-w-[300px]",
          )}
        >
          <div className="flex items-center gap-2 border-b border-white/25 bg-black px-4 py-2.5 text-xs text-white">
            <Image
              src="/images/choir-mark.png"
              unoptimized
              alt=""
              width={22}
              height={22}
              className="h-5 w-auto object-contain invert"
            />
            <span className="font-heading font-semibold">Chalmers Sångkör</span>
          </div>
          <div
            className={cn(
              "grid gap-4 bg-black p-4 text-white @sm:p-5",
              !mobile && "@min-[260px]:grid-cols-[0.95fr_1.1fr]",
            )}
          >
            <div className="min-w-0 space-y-3 self-center">
              <div className="space-y-2.5">
                {block(
                  "title",
                  <p className="font-heading text-[clamp(1.4rem,6cqw,3.25rem)] leading-none font-semibold tracking-tight wrap-anywhere whitespace-pre-line">
                    {draft.title || "Rubrik"}
                  </p>,
                )}
                {block(
                  "description",
                  <p className="min-h-4 text-xs leading-relaxed wrap-anywhere whitespace-pre-line text-white/75">
                    {draft.description || (onSelect ? "Inledningstext" : "")}
                  </p>,
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                {block(
                  "primary",
                  <span className="rounded-full bg-white px-2.5 py-1.5 wrap-anywhere text-black">
                    {draft.primary.label || "Första knappen"}
                  </span>,
                )}
                {block(
                  "secondary",
                  <span className="inline-flex items-center gap-1 wrap-anywhere">
                    {draft.secondary.label || "Andra knappen"}{" "}
                    <ArrowUpRight
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                  </span>,
                )}
              </div>
            </div>
            {block(
              "image",
              <figure className="min-w-0">
                <FrontPageHeroImage
                  draft={draft}
                  className={cn(
                    "aspect-[4/3] rounded-t-sm rounded-br-[2.5rem] rounded-bl-sm",
                    !mobile && "@min-[260px]:aspect-square",
                  )}
                />
                {draft.credit && (
                  <figcaption className="mt-2 text-right text-[10px] wrap-anywhere text-white/70">
                    Foto: {draft.credit}
                  </figcaption>
                )}
              </figure>,
            )}
          </div>
          <div>
            {sectionEditor ?? (
              <div className="divide-y divide-[#e5e7e4]">
                {draft.sections
                  .filter((section) => section.visible)
                  .map(({ id }) => (
                    <div key={id} className="bg-white px-4 py-3 @sm:px-5">
                      <p className="text-[11px] font-medium text-[#536253]">
                        {sectionLabels[id]}
                      </p>
                      <p className="mt-0.5 font-heading text-base font-semibold tracking-tight @sm:text-lg">
                        {sectionHeadings[id]}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
