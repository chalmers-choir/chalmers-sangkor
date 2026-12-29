import { applicationStorage, type Storage } from "@chalmers-choir/storage";
import type { ApplicationRuntime } from "@chalmers-choir/runtime";
import { fileStorage } from "@chalmers-choir/storage/files";
import type { PublicationDatabase } from "@/lib/publication/store";

let connection: Storage | undefined;
let cliConnection: Storage | undefined;

/** Application connections use validated runtime; CLI/fixture calls remain independently scoped. */
export function mediaStorage(runtime?: ApplicationRuntime) {
  if (runtime)
    return (connection ??= applicationStorage("chalmers-sangkor", process.env, {
      local: "required",
      runtime,
    }));
  return (cliConnection ??= applicationStorage(
    "chalmers-sangkor",
    process.env,
    {
      local: "required",
    },
  ));
}

export function managedImages(
  db: PublicationDatabase,
  objects = mediaStorage(),
) {
  return fileStorage(db, objects, { retentionDays: 90 });
}
