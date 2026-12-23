export const maximumImageBytes = 12 * 1024 * 1024;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export type FocalPoint = { x: number; y: number };

export function imageAddress(id: string, preview = false) {
  return `${preview ? "/api/admin/media" : "/media"}/${id}/`;
}

export function imageVersion(address: string) {
  return (
    /^\/media\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/$/.exec(
      address,
    )?.[1] ?? null
  );
}

export type ImageUsage = {
  unitId: string;
  label: string;
  snapshot: "working" | "current";
};

export function imageChoiceLabel(image: LibraryImage) {
  const label = `${image.alt} · filversion ${image.fileVersion ?? 1}`;
  return image.credit ? `${label} · ${image.credit}` : label;
}

export type LibraryImage = {
  fileVersion?: number;
  usage?: ImageUsage[];
  deletionPending?: boolean;
  /** Set while a pending deletion waits for the image's upload link to expire. */
  removableAt?: string;
  id: string;
  mediaId: string;
  alt: string;
  credit: string;
  revision: number;
  width: number | null;
  height: number | null;
  contentType: string;
  size: number;
};
