"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Search } from "lucide-react";

import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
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
  const [search, setSearch] = useState("");
  const filtered = images.filter((image) =>
    `${image.alt} ${image.credit}`
      .toLocaleLowerCase("sv-SE")
      .includes(search.toLocaleLowerCase("sv-SE")),
  );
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
      const uploaded = await fetch(prepared.uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      }).catch(() => null);
      if (!uploaded?.ok) throw new Error("Uppladdningen avbröts. Försök igen.");
      setMessage("Originalet är uppladdat. Kontrollerar bilden…");
      try {
        await changeImage({ operation: "recover", id: prepared.id });
      } catch (error) {
        setMessage(
          "Originalet är uppladdat men bildkontrollen väntar. Försök kontrollera igen.",
        );
        throw error;
      }
      await refreshLibrary();
      finishUpload();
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

      <div className="flex items-center gap-2 rounded-lg border border-[#d9dfd5] bg-white px-3">
        <Search aria-hidden="true" className="size-4 text-muted-foreground" />
        <Input
          aria-label="Sök bilder"
          placeholder="Sök bilder"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="border-0 shadow-none focus-visible:ring-0"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((image) => (
          <ImageMetadata
            key={image.id}
            image={image}
            onRemoved={async (removed) => {
              await refreshLibrary();
              setLibraryMessage(
                removed
                  ? "Bildversionen och dess lagrade original är borttagna."
                  : "",
              );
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
                images.map((entry) => (entry.id === next.id ? next : entry)),
              )
            }
          />
        ))}
      </div>
      {images.length > 0 && filtered.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Inga bilder matchar sökningen.
        </p>
      )}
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

/** Rounded up to the next minute, so the deletion works at the time shown. */
function removalTime(removableAt: string) {
  const minute = 60_000;
  return new Date(
    Math.ceil(Date.parse(removableAt) / minute) * minute,
  ).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
}

/** Whether a pending deletion must still wait. Updates itself when the wait is over. */
function useRemovalWait(removableAt: string | undefined) {
  const [now, setNow] = useState(0);
  const waiting = !!removableAt && Date.parse(removableAt) > now;

  useEffect(() => {
    if (!removableAt) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(Date.parse(removableAt) - Date.now(), 0),
    );
    return () => clearTimeout(timer);
  }, [removableAt]);

  return waiting;
}

function ImageMetadata({
  image,
  onSaved,
  onRemoved,
  onReplace,
}: {
  image: LibraryImage;
  onSaved: (next: LibraryImage) => void;
  onRemoved: (removed: boolean) => Promise<unknown>;
  onReplace: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [alt, setAlt] = useState(image.alt);
  const [credit, setCredit] = useState(image.credit);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const inUse = !!image.usage?.length;
  const waiting = useRemovalWait(image.removableAt);

  async function save() {
    setPending(true);
    setMessage("");
    try {
      onSaved(
        await changeImage({
          operation: "metadata",
          id: image.id,
          expected: image.revision,
          alt,
          credit,
        }),
      );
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
      await onRemoved(result.removed);
      // The dialog stays open until the image is gone, so the reason belongs here.
      if (!result.removed && !result.retryAt)
        setMessage(
          "Lagringstjänsten kunde inte ta bort originalet. Försök igen om en stund.",
        );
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
    <div
      data-image-id={image.id}
      className="overflow-hidden rounded-xl border border-[#e0e5dc] bg-white"
    >
      <div>
        {!image.deletionPending && (
          <Image
            className="aspect-[4/3] w-full object-cover"
            src={imageAddress(image.id, true)}
            alt=""
            width={96}
            height={64}
            unoptimized
          />
        )}
      </div>
      <div className="flex items-center gap-2 p-3">
        <div className="min-w-0 flex-1 text-sm">
          {image.alt}
          {image.deletionPending && (
            <p className="text-muted-foreground">Borttagning väntar</p>
          )}
        </div>
        <div>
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
                      ? "Borttagning väntar"
                      : `Bildversion ${image.fileVersion ?? 1}`}
                  </p>
                  <p className="text-muted-foreground">
                    {image.width} × {image.height} px · {image.contentType}
                    {!image.deletionPending && " · Originalet behålls"}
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
                    {image.deletionPending && (
                      <p className="text-sm">
                        {waiting
                          ? `Bilden laddades upp nyligen och kan inte tas bort helt ännu. Uppladdningslänken gäller i tio minuter, och en fil som togs bort innan dess skulle kunna laddas upp igen. Bilden kan inte längre användas. Slutför borttagningen kl. ${removalTime(image.removableAt!)}.`
                          : "Bilden kan inte längre användas, men originalet finns kvar i lagringen. Slutför borttagningen för att ta bort det."}
                      </p>
                    )}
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
                        disabled={pending || waiting}
                        onClick={remove}
                      >
                        {image.deletionPending
                          ? "Slutför borttagningen"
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
        </div>
      </div>
    </div>
  );
}
