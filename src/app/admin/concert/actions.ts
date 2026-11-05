"use server";
import { headers } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { mutateConcert, type ConcertOperation } from "@/lib/concerts/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function concertAction(
  operation: ConcertOperation,
  expected: number,
  content?: unknown,
  id?: string,
) {
  try {
    return await mutateConcert(
      await headers(),
      operation,
      expected,
      content,
      async (paths) => {
        revalidateTag("publications", { expire: 0 });
        for (const path of paths) revalidatePath(path);
      },
      id,
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}
