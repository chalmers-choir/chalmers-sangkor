"use server";
import { headers } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { AdminAccessError } from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";
import { mutateAbout } from "@/lib/about/server";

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
      async (paths) => {
        revalidateTag("publications", { expire: 0 });
        for (const path of paths) revalidatePath(path);
      },
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}
