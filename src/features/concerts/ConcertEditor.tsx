"use client";

import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import type {
  ConcertOperation,
  ownerConcert,
} from "@/features/concerts/server";
import type { LibraryImage } from "@/features/media/contract";

import { concertAction } from "./actions";
import { ConcertSections } from "./ConcertSections";

type State = Awaited<ReturnType<typeof ownerConcert>>;

export function ConcertEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const query = `?id=${encodeURIComponent(initial.id)}`;
  const editor = usePublicationEditor<State, ConcertOperation>(
    initial,
    `/api/admin/concerts/${query}`,
    (request) => concertAction({ ...request, id: initial.id }),
    "Svaret kunde inte hämtas. Läs in senaste versionen innan du försöker ändra publiceringen igen.",
  );
  const { state, draft, setDraft, pending, recovery, writesPaused, dirty } =
    editor;
  const visibility = !state.current || state.hidden ? "show" : "hide";

  return (
    <PublicationForm
      title="Redigera konsert"
      description="Förhandsvisning visar ditt sparade utkast. Dölj och visa ändrar bara synligheten och behåller publicerat innehåll och utkast."
      editor={editor}
      back={{ href: "/admin/concerts/", label: "Alla konserter" }}
      previewHref={`/admin/concerts/preview/${query}`}
      publicLink={
        state.current && !state.hidden
          ? {
              href: `/konserter/${state.current.slug}/`,
              label: "Visa publicerad konsert",
            }
          : undefined
      }
      actions={
        <Button
          variant="outline"
          type="button"
          disabled={
            writesPaused || state.refreshPending || (!state.current && dirty)
          }
          onClick={() => editor.runPublicationAction(visibility)}
        >
          {visibility === "show"
            ? "Visa på webbplatsen"
            : "Dölj från webbplatsen"}
        </Button>
      }
    >
      <ConcertSections
        draft={draft}
        setDraft={setDraft}
        disabled={pending && recovery?.kind === "reload"}
        images={images}
      />
    </PublicationForm>
  );
}
