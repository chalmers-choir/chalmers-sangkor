"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateContacts } from "./server";

export async function contactsAction(request: PublicationRequest) {
  return adminAction(async () => mutateContacts(await headers(), request));
}
