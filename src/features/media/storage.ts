import { applicationStorage, type Storage } from "@chalmers-choir/storage";
import { fileStorage } from "@chalmers-choir/storage/files";
import type { PublicationDatabase } from "@/lib/publication/store";

let connection: Storage | undefined;

export function mediaStorage() {
  return (connection ??= applicationStorage("chalmers-sangkor", process.env, {
    local: "required",
  }));
}

export function managedImages(
  db: PublicationDatabase,
  objects = mediaStorage(),
) {
  return fileStorage(db, objects, { retentionDays: 90 });
}
