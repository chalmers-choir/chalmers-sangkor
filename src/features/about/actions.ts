"use server";
import { headers } from "next/headers";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { AdminAccessError } from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";
import { mutateAbout, ownerAbout } from "@/features/about/server";

export async function aboutAction(
  operation: "save" | "publish" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateAbout(
      await headers(),
      operation,
      expected,
      content,
      invalidatePublication,
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}

export async function reloadAbout() {
  return ownerAbout(await headers());
}
