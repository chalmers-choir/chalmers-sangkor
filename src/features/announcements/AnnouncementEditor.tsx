"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { AdminSection } from "@/components/admin/AdminSection";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { SwitchField } from "@/components/admin/SwitchField";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

import {
  announcementAction,
  deleteAnnouncementAction,
  reloadAnnouncement,
  type AnnouncementRequest,
} from "./actions";
import type { AnnouncementContent } from "./contract";
import type { ownerAnnouncement } from "./server";

type State = Awaited<ReturnType<typeof ownerAnnouncement>>;

export function AnnouncementEditor({
  id,
  initial,
  images,
}: {
  id: string;
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor<State, AnnouncementRequest["operation"]>(
    initial,
    () => reloadAnnouncement(id),
    (request) => announcementAction(id, request),
  );
  const { draft, setDraft, state } = editor;
  const published = state.current !== null;
  const livePath = `/${state.current?.slug ?? draft.slug}/`;

  function update(change: Partial<AnnouncementContent>) {
    setDraft({ ...draft, ...change });
  }

  return (
    <PublicationForm
      title={draft.title || "Ny sida"}
      description="En tillfällig sida med egen adress. Publicerade sidor visas som inlägg under Aktuellt på startsidan."
      editor={editor}
      back={{ href: "/admin/pages/", label: "Sidor" }}
      previewHref={`/admin/pages/announcements/${id}/preview/`}
      publicLink={
        published && !state.hidden
          ? { href: livePath, label: `Visa ${livePath}` }
          : undefined
      }
      actions={
        published && (
          <Button
            type="button"
            variant="outline"
            disabled={editor.writesPaused}
            onClick={() =>
              editor.runPublicationAction(state.hidden ? "show" : "hide")
            }
          >
            {state.hidden ? "Visa sidan igen" : "Dölj sidan"}
          </Button>
        )
      }
    >
      <AdminSection title="Sida">
        <Field>
          <FieldLabel htmlFor="announcement-title">Rubrik</FieldLabel>
          <Input
            id="announcement-title"
            required
            maxLength={200}
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="announcement-slug">Adress</FieldLabel>
          <div className="flex items-center rounded-lg border border-input focus-within:ring-3 focus-within:ring-ring/50">
            <span className="pl-2.5 text-sm text-muted-foreground">
              chalmerssangkor.se/
            </span>
            <Input
              id="announcement-slug"
              required
              maxLength={80}
              className="border-0 pl-0.5 focus-visible:ring-0"
              value={draft.slug}
              onChange={(event) => update({ slug: event.target.value })}
            />
          </div>
          {published && draft.slug !== state.current?.slug && (
            <FieldDescription>
              Den gamla adressen slutar fungera när du publicerar.
            </FieldDescription>
          )}
        </Field>
      </AdminSection>

      <AdminSection title="På startsidan">
        <SwitchField
          checked={draft.showOnFrontPage}
          onCheckedChange={(showOnFrontPage) => update({ showOnFrontPage })}
        >
          Visa som inlägg under Aktuellt
        </SwitchField>
        {draft.showOnFrontPage && (
          <>
            <Field>
              <FieldLabel htmlFor="announcement-until">
                Sista dag på startsidan · valfritt
              </FieldLabel>
              <Input
                id="announcement-until"
                type="date"
                className="w-fit"
                value={draft.frontPageUntil}
                onChange={(event) =>
                  update({ frontPageUntil: event.target.value })
                }
              />
              <FieldDescription>
                Efter dagen försvinner inlägget från startsidan. Sidan finns
                kvar på sin adress tills du döljer eller tar bort den.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="announcement-summary">
                Ingress · valfritt
              </FieldLabel>
              <Textarea
                id="announcement-summary"
                maxLength={400}
                rows={3}
                value={draft.summary}
                onChange={(event) => update({ summary: event.target.value })}
              />
              <FieldDescription>
                Visas i inlägget på startsidan. Lämnar du den tom visas början
                av texten.
              </FieldDescription>
            </Field>
          </>
        )}
        <ImageSelect
          id="announcement-image"
          label="Omslagsbild · valfritt"
          value={draft.image}
          onChange={(image) => update({ image })}
          images={images}
          noneLabel="Ingen bild"
        />
      </AdminSection>

      <RichTextEditor
        id="announcement-body"
        label="Text"
        value={draft.body}
        onChange={(body) => update({ body })}
        images={images}
        width={760}
      />

      <DeleteAnnouncement
        id={id}
        title={draft.title}
        expected={state.version}
        disabled={editor.writesPaused}
      />
    </PublicationForm>
  );
}

function DeleteAnnouncement({
  id,
  title,
  expected,
  disabled,
}: {
  id: string;
  title: string;
  expected: number;
  disabled: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function remove() {
    setError("");
    start(async () => {
      const result = await deleteAnnouncementAction(id, expected);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      router.push("/admin/pages/");
    });
  }

  return (
    <AdminSection title="Ta bort">
      <p className="text-sm text-muted-foreground">
        Sidan och dess utkast försvinner. Bilderna finns kvar i bildbiblioteket.
      </p>
      <Dialog>
        <DialogTrigger
          render={<Button type="button" variant="destructive" />}
          disabled={disabled}
        >
          Ta bort sidan
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ta bort {title}?</DialogTitle>
            <DialogDescription>
              Det går inte att ångra. Publicerade länkar till sidan slutar
              fungera.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Avbryt
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={remove}
            >
              Ta bort
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminSection>
  );
}
