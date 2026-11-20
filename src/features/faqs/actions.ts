"use server";
import { headers } from "next/headers";
import { invalidatePublication } from "@/lib/publication/invalidate";
import { mutateFaqs } from "@/features/faqs/server";
import { PublicationError } from "@/lib/publication/store";
import { AdminAccessError } from "@/lib/auth/server";
export async function faqsAction(
  operation: "save" | "publish" | "refresh",
  expected: number,
  content?: unknown,
) {
  try {
    return await mutateFaqs(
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
