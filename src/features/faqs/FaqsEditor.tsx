"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";

import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { rehearsalFaqId, type Faq } from "@/features/faqs/contract";
import type { ownerFaqs } from "@/features/faqs/server";

import { faqsAction, reloadFaqs } from "./actions";

type State = Awaited<ReturnType<typeof ownerFaqs>>;

export function FaqsEditor({ initial }: { initial: State }) {
  const editor = usePublicationEditor(initial, reloadFaqs, faqsAction);
  const { draft, setDraft, pending } = editor;
  const [openIds, setOpenIds] = useState<string[]>([]);

  function update(id: string, change: Partial<Faq>) {
    setDraft(draft.map((faq) => (faq.id === id ? { ...faq, ...change } : faq)));
  }

  function move(index: number, offset: number) {
    const next = [...draft];
    const other = index + offset;
    [next[index], next[other]] = [next[other], next[index]];
    setDraft(next);
  }

  function open(id: string) {
    setOpenIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  function toggle(id: string) {
    setOpenIds((ids) =>
      ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    );
  }

  function add() {
    const id = crypto.randomUUID();
    setDraft([...draft, { id, question: "", answer: "" }]);
    open(id);
  }

  return (
    <PublicationForm
      title="Redigera vanliga frågor"
      editor={editor}
      previewHref="/admin/faqs/preview/"
      publicLink={{
        href: "/sok-till-koren/",
        label: "Visa publicerade frågor",
      }}
    >
      <div className="space-y-2">
        {draft.map((faq, index) => {
          const isOpen = openIds.includes(faq.id);
          const rehearsal = faq.id === rehearsalFaqId;

          return (
            <Card key={faq.id} className="faq-editor-card gap-0 py-0">
              <div className="flex items-center gap-1 px-3 py-1">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 text-left text-sm font-medium"
                  aria-expanded={isOpen}
                  aria-controls={`faq-fields-${faq.id}`}
                  onClick={() => toggle(faq.id)}
                >
                  <span className="min-w-0">{faq.question || "Ny fråga"}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={
                      isOpen
                        ? "size-4 shrink-0 rotate-180 transition"
                        : "size-4 shrink-0 transition"
                    }
                  />
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  disabled={pending || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Flytta fråga ${index + 1} uppåt`}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  disabled={pending || index === draft.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Flytta fråga ${index + 1} nedåt`}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  disabled={pending}
                  onClick={() => setDraft(draft.filter((f) => f.id !== faq.id))}
                  aria-label={`Ta bort fråga ${index + 1}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>

              <fieldset
                id={`faq-fields-${faq.id}`}
                className="space-y-3 border-t p-3"
                hidden={!isOpen}
                // Open a closed card when the browser reports a missing field in it.
                onInvalid={(event) => {
                  event.currentTarget.hidden = false;
                  open(faq.id);
                }}
              >
                <Field>
                  <FieldLabel htmlFor={`question-${faq.id}`}>Fråga</FieldLabel>
                  <Input
                    id={`question-${faq.id}`}
                    required
                    maxLength={500}
                    value={faq.question}
                    onChange={(e) =>
                      update(faq.id, { question: e.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`answer-${faq.id}`}>
                    {rehearsal ? "Inledning till svaret (valfritt)" : "Svar"}
                  </FieldLabel>
                  <Textarea
                    id={`answer-${faq.id}`}
                    required={!rehearsal}
                    maxLength={5000}
                    value={faq.answer}
                    onChange={(e) => update(faq.id, { answer: e.target.value })}
                  />
                  {rehearsal && (
                    <FieldDescription>
                      Efter inledningen visas körernas publicerade
                      repetitionstider. De uppdateras när en kör publiceras.{" "}
                      <AdminLink href="/admin/pages/">
                        Redigera körer →
                      </AdminLink>
                    </FieldDescription>
                  )}
                </Field>
              </fieldset>
            </Card>
          );
        })}
      </div>

      <Button
        variant="outline"
        type="button"
        disabled={pending || draft.length >= 100}
        onClick={add}
      >
        <Plus aria-hidden="true" />
        Lägg till fråga
      </Button>
    </PublicationForm>
  );
}
