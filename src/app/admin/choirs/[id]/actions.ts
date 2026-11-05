"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { mutateChoir } from "@/lib/choirs/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function choirAction(
  id: string,
  operation: "save" | "publish" | "restore" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateChoir(
      await headers(),
      id,
      operation,
      expected,
      content,
      async (paths) => {
        for (const path of paths) revalidatePath(path);
      },
    );
  } catch (e) {
    if (e instanceof PublicationError || e instanceof AdminAccessError)
      return { error: e.message };
    throw e;
  }
}
