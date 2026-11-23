"use client";

import { useState } from "react";
import Image from "next/image";
import { Pencil, Plus } from "lucide-react";
import posthog from "posthog-js";

import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { upload } from "@vercel/blob/client";
import {
  imageAddress,
  maximumImageBytes,
  type LibraryImage,
} from "@/features/media/contract";
import { ImageUploadDialog } from "./ImageUploadDialog";

async function changeImage(input: unknown) {
  const response = await fetch("/api/admin/media/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error ?? "Bildåtgärden misslyckades.");
  return result;
}

export function ImageLibrary({ initial }: { initial: LibraryImage[] }) {
  const [images, setImages] = useState(initial);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [libraryMessage, setLibraryMessage] = useState("");
  const [replaces, setReplaces] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [credit, setCredit] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function refreshLibrary() {
    const response = await fetch("/api/admin/media/", { cache: "no-store" });
    if (!response.ok)
      throw new Error("Bildbiblioteket kunde inte hämtas. Logga in igen.");
    const next: LibraryImage[] = await response.json();
    setImages(next);
    return next;
  }
  function finishUpload() {
    posthog.capture("media_upload_completed", {
      is_replacement: Boolean(replaces),
    });
    setUploadId(null);
    setLibraryMessage("Bilden är kontrollerad och sparad i biblioteket.");
    setUploadOpen(false);
    setFile(null);
  }

  async function uploadFile() {
    setPending(true);
    setError("");
    setMessage("");
    setUploadId(null);
    try {
      if (!file || file.size > maximumImageBytes)
        throw new Error("Välj en bild, högst 12 MB.");
      const prepared = await changeImage({
        operation: "prepare",
        ...(replaces ? { replaces } : {}),
        alt,
        credit,
        contentType: file.type,
        size: file.size,
      });
      setUploadId(prepared.id);
      await upload(prepared.pathname, file, {
        access: "private",
        handleUploadUrl: "/api/admin/media/upload/",
        clientPayload: prepared.id,
        contentType: file.type,
      });
      setMessage("Originalet är uppladdat. Väntar på bildkontroll…");
      for (let attempt = 0; attempt < 12; attempt++) {
        const next = await refreshLibrary();
        if (next.some((image) => image.id === prepared.id)) {
          finishUpload();
          return;
        }
        await new Promise((done) => setTimeout(done, 1000));
      }
      setMessage(
        "Originalet är uppladdat men bildkontrollen väntar. Försök kontrollera igen.",
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Uppladdningen misslyckades.",
      );
    } finally {
      setPending(false);
    }
  }
  async function retryUploadCheck(id: string) {
    setPending(true);
    setError("");
    try {
      await changeImage({ operation: "recover", id });
      await refreshLibrary();
      finishUpload();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Kontrollen misslyckades.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <AdminPanel title="Bildbibliotek">
      <Dialog
        open={uploadOpen}
        onOpenChange={(open) => {
          if (!pending) setUploadOpen(open);
        }}
      >
        <DialogTrigger
          render={<Button />}
          onClick={() => {
            setReplaces("");
            setAlt("");
            setCredit("");
            setFile(null);
            setError("");
            setMessage("");
          }}
        >
          <Plus aria-hidden="true" />
          Ladda upp en bild
        </DialogTrigger>
        <ImageUploadDialog
          images={images}
          replaces={replaces}
          alt={alt}
          credit={credit}
          pending={pending}
          uploadId={uploadId}
          error={error}
          message={message}
          onReplacementChange={setReplaces}
          onAltChange={setAlt}
          onCreditChange={setCredit}
          onFileChange={setFile}
          onUpload={uploadFile}
          onRetry={retryUploadCheck}
        />
      </Dialog>

      {libraryMessage && (
        <p role="status" className="text-sm">
          {libraryMessage}
        </p>
      )}

      <Card className="py-0">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-muted-foreground">
            <tr>
              <th className="p-3 font-medium">Bild</th>
              <th className="p-3 font-medium">Beskrivning</th>
              <th className="p-3">
                <span className="sr-only">Åtgärd</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {images.map((image) => (
              <ImageMetadata
                key={image.id}
                image={image}
                onRemoved={async (message) => {
                  await refreshLibrary();
                  setLibraryMessage(message);
                }}
                onReplace={() => {
                  setReplaces(image.id);
                  setAlt(image.alt);
                  setCredit(image.credit);
                  setError("");
                  setMessage("");
                  setFile(null);
                  setUploadOpen(true);
                }}
                onSaved={(next) =>
                  setImages(
                    images.map((entry) =>
                      entry.id === next.id ? next : entry,
                    ),
                  )
                }
              />
            ))}
          </tbody>
        </table>
      </Card>
      {!images.length && (
        <p className="text-muted-foreground">
          Inga färdigkontrollerade bilder ännu.
        </p>
      )}
    </AdminPanel>
  );
}

const snapshotLabels = {
  working: "sparat utkast",
  current: "publicering (även tillfälligt dold)",
};

function ImageMetadata({
  image,
  onSaved,
  onRemoved,
  onReplace,
}: {
  image: LibraryImage;
  onSaved: (next: LibraryImage) => void;
  onRemoved: (message: string) => Promise<unknown>;
  onReplace: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [alt, setAlt] = useState(image.alt);
  const [credit, setCredit] = useState(image.credit);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const inUse = !!image.usage?.length;

  async function save() {
    setPending(true);
    setMessage("");
    try {
      const next = await changeImage({
        operation: "metadata",
        id: image.id,
        expected: image.revision,
        alt,
        credit,
      });
      onSaved(next);
      posthog.capture("media_metadata_updated");
      setMessage(
        "Bilduppgifterna är sparade. Befintliga placeringar behåller sin text.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Kunde inte spara.");
    } finally {
      setPending(false);
    }
  }

  // The first click asks for confirmation; a pending deletion retries at once.
  async function remove() {
    if (!image.deletionPending && !confirmRemoval) {
      setConfirmRemoval(true);
      return;
    }

    setPending(true);
    setMessage("");
    try {
      const result = await changeImage({ operation: "remove", id: image.id });
      await onRemoved(
        result.retryAt
          ? `Versionen är spärrad. Uppladdningsbehörigheten löper ut ${new Date(result.retryAt).toLocaleTimeString("sv-SE")}. Försök slutföra borttagningen därefter.`
          : result.cleanupPending
            ? "Versionen är spärrad. Lagringstjänsten kunde inte ta bort originalet. Försök slutföra borttagningen igen."
            : "Bildversionen och dess lagrade original är borttagna.",
      );
      if (!result.retryAt && !result.cleanupPending) {
        posthog.capture("media_removed");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Kunde inte ta bort bilden.",
      );
    } finally {
      setPending(false);
      setConfirmRemoval(false);
    }
  }

  return (
    <tr data-image-id={image.id}>
      <td className="p-3">
        {!image.deletionPending && (
          <Image
            className="h-16 w-24 rounded-md object-cover"
            src={imageAddress(image.id, true)}
            alt=""
            width={96}
            height={64}
            unoptimized
          />
        )}
      </td>
      <td className="p-3">
        {image.alt}
        {image.deletionPending && (
          <p className="text-muted-foreground">Borttagning väntar</p>
        )}
      </td>
      <td className="p-3 text-right">
        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (pending) return;
            if (next) {
              setAlt(image.alt);
              setCredit(image.credit);
              setMessage("");
              setConfirmRemoval(false);
            }
            setOpen(next);
          }}
        >
          <DialogTrigger
            render={<Button variant="ghost" size="icon" />}
            aria-label={`Redigera ${image.alt}`}
          >
            <Pencil aria-hidden="true" />
          </DialogTrigger>
          <DialogContent
            showCloseButton={!pending}
            className="max-h-[90dvh] overflow-y-auto text-left sm:max-w-xl"
          >
            <DialogHeader>
              <DialogTitle>Redigera bild</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              {!image.deletionPending && (
                <Image
                  className="w-full rounded-lg"
                  src={imageAddress(image.id, true)}
                  alt={image.alt}
                  width={360}
                  height={240}
                  unoptimized
                />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-medium">
                  {image.deletionPending
                    ? "Borttagning väntar på lagringstjänsten"
                    : `Bildversion ${image.fileVersion ?? 1}`}
                </p>
                <p className="text-muted-foreground">
                  {image.width} × {image.height} px · {image.contentType} ·
                  Originalet behålls
                </p>
              </div>

              {inUse ? (
                <div className="text-sm">
                  <p>Kan inte tas bort. Används i:</p>
                  <ul className="list-disc pl-5">
                    {image.usage!.map((use) => (
                      <li key={`${use.unitId}-${use.snapshot}`}>
                        {use.label} · {snapshotLabels[use.snapshot]}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Oanvänd version. Inget sparat utkast eller någon bevarad
                  publicering använder den.
                </p>
              )}

              <fieldset
                disabled={pending || image.deletionPending}
                className="space-y-4"
              >
                <legend className="sr-only">Bilduppgifter</legend>
                <Field>
                  <FieldLabel htmlFor={`alt-${image.id}`}>
                    Bildbeskrivning
                  </FieldLabel>
                  <Textarea
                    id={`alt-${image.id}`}
                    value={alt}
                    onChange={(event) => setAlt(event.target.value)}
                    required
                    maxLength={1000}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`credit-${image.id}`}>
                    Fotograf / bildkälla (om känt)
                  </FieldLabel>
                  <Input
                    id={`credit-${image.id}`}
                    value={credit}
                    onChange={(event) => setCredit(event.target.value)}
                    maxLength={1000}
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={pending}>
                    Spara bilduppgifter
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onReplace();
                    }}
                  >
                    Ladda upp ny version
                  </Button>
                </div>
              </fieldset>

              {!inUse && (
                <div className="space-y-2 border-t pt-4">
                  {confirmRemoval && (
                    <p className="text-sm">
                      Ta bort just denna version och dess original permanent?
                      Åtgärden kan inte ångras.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="destructive"
                      type="button"
                      disabled={pending}
                      onClick={remove}
                    >
                      {image.deletionPending
                        ? "Försök slutföra borttagningen"
                        : confirmRemoval
                          ? "Ja, ta bort versionen permanent"
                          : "Ta bort oanvänd version"}
                    </Button>
                    {confirmRemoval && (
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => setConfirmRemoval(false)}
                      >
                        Avbryt borttagning
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {message && (
                <p role="status" className="text-sm">
                  {message}
                </p>
              )}
            </form>
          </DialogContent>
        </Dialog>
      </td>
    </tr>
  );
}
