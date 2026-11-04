"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { mutateRecruitment } from "@/lib/recruitment/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function recruitmentAction(
  operation: "save" | "publish" | "restore" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateRecruitment(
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
