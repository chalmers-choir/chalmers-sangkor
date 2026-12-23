"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateFaqs, ownerFaqs } from "./server";

export async function faqsAction(request: PublicationRequest) {
  return adminAction(async () => mutateFaqs(await headers(), request));
}

export async function reloadFaqs() {
  return adminAction(async () => ownerFaqs(await headers()));
}
