"use server";
import { headers } from "next/headers";
import { invalidatePublication } from "@/lib/publication/invalidate";
import {
  mutateConcert,
  type ConcertOperation,
} from "@/features/concerts/server";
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
      invalidatePublication,
      id,
    );
  } catch (error) {
    if (error instanceof PublicationError || error instanceof AdminAccessError)
      return { error: error.message };
    throw error;
  }
}
