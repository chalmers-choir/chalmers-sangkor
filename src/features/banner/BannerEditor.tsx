"use client";

import { SwitchField } from "@/components/admin/SwitchField";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ownerBanner } from "@/features/banner/server";
import { TemporaryBanner } from "@/features/banner/TemporaryBanner";

import { bannerAction, reloadBanner } from "./actions";

type State = Awaited<ReturnType<typeof ownerBanner>>;

export function BannerEditor({ initial }: { initial: State }) {
  const editor = usePublicationEditor(initial, reloadBanner, bannerAction);
  const { draft, setDraft } = editor;

  return (
    <PublicationForm title="Tillfällig banner" editor={editor}>
      <section aria-label="Förhandsvisning av banner" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Förhandsvisning</h2>
          <span className="text-xs text-muted-foreground">
            {draft.enabled ? "På i utkastet" : "Avstängd i utkastet"}
          </span>
        </div>
        <TemporaryBanner
          banner={{
            ...draft,
            enabled: true,
            url: "",
            text: draft.text || "Din bannertext visas här",
          }}
        />
      </section>

      <div className="space-y-5 border-t pt-5">
        <SwitchField
          checked={draft.enabled}
          onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
        >
          Visa bannern
        </SwitchField>

        <Field>
          <FieldLabel htmlFor="banner-text">Text</FieldLabel>
          <Input
            id="banner-text"
            maxLength={300}
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            required={draft.enabled}
          />
        </Field>

        <div className="grid items-end gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Field>
            <FieldLabel htmlFor="banner-url">Länk (valfri)</FieldLabel>
            <Input
              id="banner-url"
              maxLength={2048}
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
              placeholder="/konserter/ eller https://..."
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="banner-color">Bakgrundsfärg</FieldLabel>
            <Input
              id="banner-color"
              type="color"
              className="h-10 w-20! p-1"
              value={draft.color}
              onChange={(e) => setDraft({ ...draft, color: e.target.value })}
            />
          </Field>
        </div>

        <SwitchField
          checked={draft.scroll}
          onCheckedChange={(scroll) => setDraft({ ...draft, scroll })}
        >
          Upprepa och rulla texten
        </SwitchField>
      </div>
    </PublicationForm>
  );
}
