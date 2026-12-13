"use client";

import {
  PublicationBadges,
  PublicationRecovery,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { SwitchField } from "@/components/admin/SwitchField";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { contactsAction } from "./actions";
import type { ownerContacts } from "./server";

type State = Awaited<ReturnType<typeof ownerContacts>>;

export function LuciaSwitch({ initial }: { initial: State }) {
  const editor = usePublicationEditor(
    initial,
    "/api/admin/contacts/",
    contactsAction,
  );
  const {
    draft,
    setDraft,
    state,
    recovery,
    pending,
    writesPaused,
    dirty,
    unpublished,
  } = editor;
  const lucia = draft.variant === "lucia";
  const refreshPending = recovery?.kind !== "reload" && state.refreshPending;

  return (
    <section className="rounded-3xl border border-[#e0e3d9] bg-white p-6 sm:p-8">
      <h2 className="font-heading text-xl font-semibold">
        Bokning och kontakt
      </h2>
      <div className="mt-5 space-y-4">
        <SwitchField
          checked={lucia}
          disabled={pending}
          onCheckedChange={(checked) =>
            setDraft({ ...draft, variant: checked ? "lucia" : "normal" })
          }
        >
          Visa Lucia-varianten
        </SwitchField>
        <p className="text-sm text-muted-foreground">
          Välj vilken version av boknings- och kontaktsidan som ska publiceras.
        </p>
        <p className="text-sm text-muted-foreground">
          Kontakterna och sidans variant publiceras tillsammans.
        </p>
        <PublicationBadges
          dirty={dirty}
          published={state.current !== null}
          unpublished={unpublished}
        />
        <PublicationRecovery {...editor} />
        {editor.error && (
          <Alert variant="destructive">
            <AlertDescription>{editor.error}</AlertDescription>
          </Alert>
        )}
        {editor.message && (
          <p role="status" className="text-sm">
            {editor.message}
          </p>
        )}
        {refreshPending && (
          <p role="status" className="text-sm">
            Uppdatering av publika sidor väntar.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={writesPaused || !dirty}
            onClick={() => editor.runPublicationAction("save")}
          >
            Spara utkast
          </Button>
          <Button
            type="button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => editor.runPublicationAction("publish")}
          >
            Publicera
          </Button>
          {refreshPending && (
            <Button
              type="button"
              variant="outline"
              disabled={writesPaused}
              onClick={() => editor.runPublicationAction("refresh")}
            >
              Försök uppdatera publika sidor igen
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
