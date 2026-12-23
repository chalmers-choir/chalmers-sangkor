"use server";

import { headers } from "next/headers";

import { importInitialContent } from "../../../scripts/initial-content";
import { serverDatabase } from "@/db/server";
import { requireWebsiteOwner } from "@/lib/auth/server";
import { describeError, log } from "@/lib/log";
import { invalidatePublication } from "@/lib/publication/invalidate";

export async function initializeSite() {
  await requireWebsiteOwner(await headers());
  try {
    await importInitialContent(serverDatabase());
  } catch (error) {
    log.error("setup.import_failed", describeError(error));
    return "Importen misslyckades. Kontrollera bildlagringen och försök igen.";
  } finally {
    await invalidatePublication(["/"], "layout");
  }
  return null;
}
