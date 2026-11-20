"use server";
import { headers } from "next/headers";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { mutateChoir } from "@/features/choirs/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function choirAction(
  id: string,
  operation: "save" | "publish" | "refresh",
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
      invalidatePublication,
    );
  } catch (e) {
    if (e instanceof PublicationError || e instanceof AdminAccessError)
      return { error: e.message };
    throw e;
  }
}
