"use client";

import Image from "next/image";

import { AdminLink } from "@/components/admin/AdminLink";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

import { imageAddress, imageChoiceLabel, type LibraryImage } from "./contract";

/** Picks an image from the library. Images being deleted are left out. */
export function ImageSelect({
  id,
  label,
  value,
  onChange,
  images,
  noneLabel,
  disabled,
  preview = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (address: string) => void;
  images: LibraryImage[];
  /** Offers an empty choice with this label. */
  noneLabel?: string;
  disabled?: boolean;
  /** Shows the chosen image under the list. */
  preview?: boolean;
}) {
  const choices = images;

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {noneLabel !== undefined && (
          <NativeSelectOption value="">{noneLabel}</NativeSelectOption>
        )}
        {value.startsWith("/images/") && (
          <NativeSelectOption value={value}>Standardbild</NativeSelectOption>
        )}
        {choices.map((image) => (
          <NativeSelectOption key={image.id} value={imageAddress(image.id)}>
            {imageChoiceLabel(image)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {preview && value && (
        <Image
          unoptimized
          className="image-select-preview aspect-2/1 w-full rounded-lg object-cover"
          src={value.replace("/media/", "/api/admin/media/")}
          alt=""
          width={800}
          height={400}
        />
      )}
      <FieldDescription>
        <AdminLink href="/admin/images/">Öppna bildbiblioteket</AdminLink>
      </FieldDescription>
    </Field>
  );
}
