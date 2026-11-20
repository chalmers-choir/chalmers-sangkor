"use server";
import { headers } from "next/headers";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { mutateBanner, ownerBanner } from "@/features/banner/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function bannerAction(
  operation: "save" | "publish" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateBanner(
      await headers(),
      operation,
      expected,
      content,
      () => invalidatePublication(["/"], "layout"),
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}

export async function reloadBanner() {
  return ownerBanner(await headers(), { initialize: false });
}
