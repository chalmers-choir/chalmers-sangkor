"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { createAnnouncementAction } from "./actions";
import { slugFromTitle } from "./contract";

/** Creates an Announcement from a title and address, then opens its editor. */
export function NewAnnouncement() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" />
        Ny sida
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {open && <NewAnnouncementForm onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function NewAnnouncementForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function create() {
    setError("");
    start(async () => {
      const result = await createAnnouncementAction({ title, slug });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      router.push(`/admin/pages/announcements/${result.id}/`);
      onClose();
    });
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        create();
      }}
    >
      <DialogHeader>
        <DialogTitle>Ny sida</DialogTitle>
        <DialogDescription>
          En tillfällig sida med egen adress. Den visas som ett inlägg under
          Aktuellt på startsidan när du har publicerat den.
        </DialogDescription>
      </DialogHeader>

      <Field>
        <FieldLabel htmlFor="new-announcement-title">Rubrik</FieldLabel>
        <Input
          id="new-announcement-title"
          required
          autoFocus
          maxLength={200}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (!slugEdited) setSlug(slugFromTitle(event.target.value));
          }}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="new-announcement-slug">Adress</FieldLabel>
        <div className="flex items-center rounded-lg border border-input focus-within:ring-3 focus-within:ring-ring/50">
          <span className="pl-2.5 text-sm text-muted-foreground">
            chalmerssangkor.se/
          </span>
          <Input
            id="new-announcement-slug"
            required
            maxLength={80}
            className="border-0 pl-0.5 focus-visible:ring-0"
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSlugEdited(true);
            }}
          />
        </div>
        <FieldDescription>
          Små bokstäver a–z, siffror och bindestreck. Du kan ändra adressen
          senare.
        </FieldDescription>
      </Field>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Avbryt
        </Button>
        <Button type="submit" disabled={pending || !title.trim() || !slug}>
          Skapa sida
        </Button>
      </DialogFooter>
    </form>
  );
}
