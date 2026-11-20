import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { imageChoiceLabel, type LibraryImage } from "@/features/media/contract";

export function ImageUploadDialog({
  images,
  replaces,
  alt,
  credit,
  pending,
  uploadId,
  error,
  message,
  onReplacementChange,
  onAltChange,
  onCreditChange,
  onFileChange,
  onUpload,
  onRetry,
}: {
  images: LibraryImage[];
  replaces: string;
  alt: string;
  credit: string;
  pending: boolean;
  uploadId: string | null;
  error: string;
  message: string;
  onReplacementChange: (value: string) => void;
  onAltChange: (value: string) => void;
  onCreditChange: (value: string) => void;
  onFileChange: (file: File | null) => void;
  onUpload: () => void;
  onRetry: (id: string) => Promise<void>;
}) {
  return (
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
            onUpload();
          }}
        >
          <fieldset disabled={pending}>
            <label htmlFor="image-replaces">Spara som</label>
            <select
              id="image-replaces"
              value={replaces}
              onChange={(event) => onReplacementChange(event.target.value)}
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
              onChange={(event) =>
                onFileChange(event.target.files?.[0] ?? null)
              }
            />
            <label htmlFor="image-alt">Bildbeskrivning</label>
            <textarea
              id="image-alt"
              value={alt}
              onChange={(event) => onAltChange(event.target.value)}
              maxLength={1000}
              required
            />
            <label htmlFor="image-credit">Fotograf / bildkälla (om känt)</label>
            <input
              id="image-credit"
              value={credit}
              onChange={(event) => onCreditChange(event.target.value)}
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
            onClick={() => onRetry(uploadId)}
          >
            Försök kontrollera originalet igen
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
      </Dialog.Popup>
    </Dialog.Portal>
  );
}
