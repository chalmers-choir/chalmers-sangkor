"use server";

import { headers } from "next/headers";

import { importInitialContent } from "../../../scripts/initial-content";
import { mediaStorage } from "@/features/media/storage";
import { websiteRuntime } from "@/lib/runtime";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { log } from "@/lib/log";
import { invalidatePublication } from "@/lib/publication/invalidate";

export async function initializeSite() {
  await requireWebsiteOwner(await headers());
  try {
    await importInitialContent(serverDatabase(), {
      objects: mediaStorage(websiteRuntime()),
    });
  } catch (error) {
    log.error("setup.import_failed", { err: error });
    return "Importen misslyckades. Kontrollera bildlagringen och försök igen.";
  } finally {
    await invalidatePublication(["/"], "layout");
  }
  return null;
}
