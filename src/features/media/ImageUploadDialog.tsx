import { Button } from "@/components/ui/button";
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { imageChoiceLabel, type LibraryImage } from "@/features/media/contract";

/** The upload form. ImageLibrary owns the state and the upload itself. */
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
    <DialogContent
      showCloseButton={!pending}
      className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
    >
      <DialogHeader>
        <DialogTitle>
          {replaces ? "Ladda upp en ny bildversion" : "Ladda upp en bild"}
        </DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onUpload();
        }}
      >
        <fieldset disabled={pending} className="space-y-5">
          <Field>
            <FieldLabel htmlFor="image-replaces">Spara som</FieldLabel>
            <NativeSelect
              id="image-replaces"
              className="w-full"
              value={replaces}
              onChange={(event) => onReplacementChange(event.target.value)}
            >
              <NativeSelectOption value="">
                Ny bild i biblioteket
              </NativeSelectOption>
              {images
                .filter((image) => !image.deletionPending)
                .map((image) => (
                  <NativeSelectOption key={image.id} value={image.id}>
                    Ny version av {imageChoiceLabel(image)}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
            <FieldDescription>
              En ny version ändrar inga placeringar. Välj sedan den nya
              versionen i det innehåll där du vill använda den. Andra
              placeringar behåller sin valda version.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="image-file">
              Bildfil (JPEG, PNG eller WebP, högst 12 MB)
            </FieldLabel>
            <Input
              id="image-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(event) =>
                onFileChange(event.target.files?.[0] ?? null)
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="image-alt">Bildbeskrivning</FieldLabel>
            <Textarea
              id="image-alt"
              value={alt}
              onChange={(event) => onAltChange(event.target.value)}
              maxLength={1000}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="image-credit">
              Fotograf / bildkälla (om känt)
            </FieldLabel>
            <Input
              id="image-credit"
              value={credit}
              onChange={(event) => onCreditChange(event.target.value)}
              maxLength={1000}
            />
          </Field>
          <Button type="submit" disabled={pending}>
            Ladda upp och kontrollera
          </Button>
        </fieldset>
      </form>
      {uploadId && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => onRetry(uploadId)}
        >
          Försök kontrollera originalet igen
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </DialogContent>
  );
}
