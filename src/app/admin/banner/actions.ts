"use server";
import { headers } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { mutateBanner } from "@/lib/banner/server";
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
      async () => {
        revalidateTag("publications", { expire: 0 });
        revalidatePath("/", "layout");
      },
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}
