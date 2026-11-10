"use client";
import { useState } from "react";
import Link from "@/app/admin/AdminLink";
import Image from "next/image";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, Plus, X } from "lucide-react";
import {
  imageAddress,
  imageChoiceLabel,
  maximumImageBytes,
  type LibraryImage,
} from "@/lib/media/contract";
async function change(input: unknown) {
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
  async function refresh() {
    const response = await fetch("/api/admin/media/", { cache: "no-store" });
    if (!response.ok)
      throw new Error("Bildbiblioteket kunde inte hämtas. Logga in igen.");
    const next: LibraryImage[] = await response.json();
    setImages(next);
    return next;
  }
  async function uploadFile() {
    setPending(true);
    setError("");
    setMessage("");
    setUploadId(null);
    try {
      if (!file || file.size > maximumImageBytes)
        throw new Error("Välj en bild, högst 12 MB.");
      const prepared = await change({
        operation: "prepare",
        ...(replaces ? { replaces } : {}),
        alt,
        credit,
        contentType: file.type,
        size: file.size,
      });
      setUploadId(prepared.id);
      const uploaded = await fetch(
        `/api/admin/media/upload/?id=${encodeURIComponent(prepared.id)}`,
        {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        },
      );
      if (!uploaded.ok) {
        const failure = await uploaded.json();
        throw new Error(failure.error ?? "Uppladdningen misslyckades.");
      }
      setMessage("Originalet är uppladdat. Väntar på bildkontroll…");
      for (let attempt = 0; attempt < 12; attempt++) {
        const next = await refresh();
        if (next.some((image) => image.id === prepared.id)) {
          setUploadId(null);
          setLibraryMessage("Bilden är kontrollerad och sparad i biblioteket.");
          setUploadOpen(false);
          setFile(null);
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
  return (
    <section className="admin-panel">
      <Link href="/admin/">← Administration</Link>
      <Dialog.Root
        open={uploadOpen}
        onOpenChange={(open) => {
          if (!pending) setUploadOpen(open);
        }}
      >
        <div className="concert-overview-heading">
          <h1>Bildbibliotek</h1>
          <Dialog.Trigger
            className="faq-add"
            aria-label="Ladda upp en bild"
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
          </Dialog.Trigger>
        </div>
        <Dialog.Portal>
          <Dialog.Backdrop className="concert-dialog-backdrop" />
          <Dialog.Popup className="concert-dialog concert-edit-dialog">
            <div className="concert-dialog-heading">
              <Dialog.Title>
                {replaces ? "Ladda upp en ny bildversion" : "Ladda upp en bild"}
              </Dialog.Title>
              <Dialog.Close
                className="concert-dialog-close"
                aria-label="Stäng"
                disabled={pending}
              >
                <X aria-hidden="true" />
              </Dialog.Close>
            </div>
            <form
              className="admin-form"
              onSubmit={(event) => {
                event.preventDefault();
                void uploadFile();
              }}
            >
              <fieldset disabled={pending}>
                <label htmlFor="image-replaces">Spara som</label>
                <select
                  id="image-replaces"
                  value={replaces}
                  onChange={(event) => setReplaces(event.target.value)}
                >
                  <option value="">Ny bild i biblioteket</option>
                  {images
                    .filter((image) => !image.deletionPending)
                    .map((image) => (
                      <option key={image.id} value={image.id}>
                        Ny version av {imageChoiceLabel(image)}
                      </option>
                    ))}
                </select>
                <p className="admin-help">
                  En ny version ändrar inga placeringar. Välj sedan den nya
                  versionen i det innehåll där du vill använda den. Andra
                  placeringar behåller sin valda version.
                </p>
                <label htmlFor="image-file">
                  Bildfil (JPEG, PNG eller WebP, högst 12 MB)
                </label>
                <input
                  id="image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <label htmlFor="image-alt">Bildbeskrivning</label>
                <textarea
                  id="image-alt"
                  value={alt}
                  onChange={(event) => setAlt(event.target.value)}
                  maxLength={1000}
                  required
                />
                <label htmlFor="image-credit">
                  Fotograf / bildkälla (om känt)
                </label>
                <input
                  id="image-credit"
                  value={credit}
                  onChange={(event) => setCredit(event.target.value)}
                  maxLength={1000}
                />
                <button className="admin-button" disabled={pending}>
                  Ladda upp och kontrollera
                </button>
              </fieldset>
            </form>
            {uploadId && (
              <button
                className="admin-button admin-secondary"
                disabled={pending}
                onClick={async () => {
                  setPending(true);
                  setError("");
                  try {
                    await change({ operation: "recover", id: uploadId });
                    await refresh();
                    setUploadId(null);
                    setLibraryMessage(
                      "Bilden är kontrollerad och sparad i biblioteket.",
                    );
                    setUploadOpen(false);
                    setFile(null);
                  } catch (error) {
                    setError(
                      error instanceof Error
                        ? error.message
                        : "Kontrollen misslyckades.",
                    );
                  } finally {
                    setPending(false);
                  }
                }}
              >
                Försök kontrollera originalet igen
              </button>
            )}
            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      {libraryMessage && <p role="status">{libraryMessage}</p>}
      <div className="media-table-wrapper">
        <table className="media-table">
          <thead>
            <tr>
              <th>Bild</th>
              <th>Beskrivning</th>
              <th>
                <span className="sr-only">Åtgärd</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {images.map((image) => (
              <ImageMetadata
                key={image.id}
                image={image}
                onRemoved={async (message) => {
                  await refresh();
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
      </div>
      {!images.length && <p>Inga färdigkontrollerade bilder ännu.</p>}
    </section>
  );
}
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
  const [alt, setAlt] = useState(image.alt),
    [credit, setCredit] = useState(image.credit);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <tr data-image-id={image.id}>
      <td>
        {!image.deletionPending && (
          <Image
            className="media-table-thumb"
            src={imageAddress(image.id, true)}
            alt=""
            width={96}
            height={64}
            unoptimized
          />
        )}
      </td>
      <td>
        {image.alt}
        {image.deletionPending && (
          <p className="admin-help">Borttagning väntar</p>
        )}
      </td>
      <td>
        <Dialog.Root
          open={open}
          onOpenChange={(next) => {
            if (!pending) {
              if (next) {
                setAlt(image.alt);
                setCredit(image.credit);
                setMessage("");
                setConfirmRemoval(false);
              }
              setOpen(next);
            }
          }}
        >
          <Dialog.Trigger
            className="media-edit-button"
            aria-label={`Redigera ${image.alt}`}
          >
            <Pencil aria-hidden="true" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="concert-dialog-backdrop" />
            <Dialog.Popup className="concert-dialog concert-edit-dialog">
              <div className="concert-dialog-heading">
                <Dialog.Title>Redigera bild</Dialog.Title>
                <Dialog.Close
                  className="concert-dialog-close"
                  aria-label="Stäng"
                  disabled={pending}
                >
                  <X aria-hidden="true" />
                </Dialog.Close>
              </div>
              <form
                className="admin-form media-card"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setPending(true);
                  setMessage("");
                  try {
                    onSaved(
                      await change({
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
                    setMessage(
                      error instanceof Error
                        ? error.message
                        : "Kunde inte spara.",
                    );
                  } finally {
                    setPending(false);
                  }
                }}
              >
                {!image.deletionPending && (
                  <Image
                    src={imageAddress(image.id, true)}
                    alt={image.alt}
                    width={360}
                    height={240}
                    unoptimized
                  />
                )}
                <p>
                  {image.width} × {image.height} px · {image.contentType} ·
                  Originalet behålls
                </p>
                <p>
                  <strong>
                    {image.deletionPending
                      ? "Borttagning väntar på lagringstjänsten"
                      : `Bildversion ${image.fileVersion ?? 1}`}
                  </strong>
                </p>
                {!!image.usage?.length ? (
                  <>
                    <p>Kan inte tas bort. Används i:</p>
                    <ul>
                      {image.usage.map((use) => (
                        <li key={`${use.unitId}-${use.snapshot}`}>
                          {use.label} ·{" "}
                          {
                            {
                              working: "sparat utkast",
                              current: "publicering (även tillfälligt dold)",
                            }[use.snapshot]
                          }
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>
                    Oanvänd version. Inget sparat utkast eller någon bevarad
                    publicering använder den.
                  </p>
                )}
                <fieldset disabled={pending || image.deletionPending}>
                  <legend>Bilduppgifter</legend>
                  <label htmlFor={`alt-${image.id}`}>Bildbeskrivning</label>
                  <textarea
                    id={`alt-${image.id}`}
                    value={alt}
                    onChange={(event) => setAlt(event.target.value)}
                    required
                    maxLength={1000}
                  />
                  <label htmlFor={`credit-${image.id}`}>
                    Fotograf / bildkälla (om känt)
                  </label>
                  <input
                    id={`credit-${image.id}`}
                    value={credit}
                    onChange={(event) => setCredit(event.target.value)}
                    maxLength={1000}
                  />
                  <button
                    className="admin-button admin-secondary"
                    disabled={pending}
                  >
                    Spara bilduppgifter
                  </button>
                  <button
                    type="button"
                    className="admin-button admin-secondary"
                    onClick={() => {
                      setOpen(false);
                      onReplace();
                    }}
                  >
                    Ladda upp ny version
                  </button>
                </fieldset>
                {!image.usage?.length && (
                  <>
                    {confirmRemoval && (
                      <p>
                        Ta bort just denna version och dess original permanent?
                        Åtgärden kan inte ångras.
                      </p>
                    )}
                    <button
                      type="button"
                      className="admin-button admin-secondary"
                      disabled={pending}
                      onClick={async () => {
                        if (!image.deletionPending && !confirmRemoval) {
                          setConfirmRemoval(true);
                          return;
                        }
                        setPending(true);
                        setMessage("");
                        try {
                          const result = await change({
                            operation: "remove",
                            id: image.id,
                          });
                          await onRemoved(
                            result.retryAt
                              ? `Versionen är spärrad. Uppladdningsbehörigheten löper ut ${new Date(result.retryAt).toLocaleTimeString("sv-SE")}. Försök slutföra borttagningen därefter.`
                              : result.cleanupPending
                                ? "Versionen är spärrad. Lagringstjänsten kunde inte ta bort originalet. Försök slutföra borttagningen igen."
                                : "Bildversionen och dess lagrade original är borttagna.",
                          );
                        } catch (error) {
                          setMessage(
                            error instanceof Error
                              ? error.message
                              : "Kunde inte ta bort bilden.",
                          );
                        } finally {
                          setPending(false);
                          setConfirmRemoval(false);
                        }
                      }}
                    >
                      {image.deletionPending
                        ? "Försök slutföra borttagningen"
                        : confirmRemoval
                          ? "Ja, ta bort versionen permanent"
                          : "Ta bort oanvänd version"}
                    </button>
                    {confirmRemoval && (
                      <button
                        type="button"
                        className="admin-button admin-secondary"
                        onClick={() => setConfirmRemoval(false)}
                      >
                        Avbryt borttagning
                      </button>
                    )}
                  </>
                )}
                {message && <p role="status">{message}</p>}
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </td>
    </tr>
  );
}
