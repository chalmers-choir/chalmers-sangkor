"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { mutateConcert } from "@/lib/concerts/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function concertAction(
  operation: "save" | "publish" | "restore" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateConcert(
      await headers(),
      operation,
      expected,
      content,
      async (paths) => {
        for (const path of paths) revalidatePath(path);
      },
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}
