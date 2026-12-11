"use client";

import { SwitchField } from "@/components/admin/SwitchField";
import { AdminSection } from "@/components/admin/AdminSection";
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
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
        <AdminSection title="Meddelande">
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

          <SwitchField
            checked={draft.scroll}
            onCheckedChange={(scroll) => setDraft({ ...draft, scroll })}
          >
            Upprepa och rulla texten
          </SwitchField>
        </AdminSection>
        <AdminSection title="Förhandsvisning">
          {draft.text && (
            <div className="space-y-2">
              {!draft.enabled && (
                <p className="text-sm text-muted-foreground">
                  Bannern är avstängd.
                </p>
              )}
              <TemporaryBanner banner={{ ...draft, enabled: true, url: "" }} />
            </div>
          )}
          {!draft.text && (
            <p className="text-sm text-muted-foreground">
              Skriv en text för att se bannern här.
            </p>
          )}
        </AdminSection>
      </div>
    </PublicationForm>
  );
}
