"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateContacts, ownerContacts } from "./server";

export async function contactsAction(request: PublicationRequest) {
  return adminAction(async () => mutateContacts(await headers(), request));
}

export async function reloadContacts() {
  return adminAction(async () => ownerContacts(await headers()));
}
