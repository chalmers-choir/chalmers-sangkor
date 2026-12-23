"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateChoir, ownerChoir } from "./server";

export async function choirAction(id: string, request: PublicationRequest) {
  return adminAction(async () => mutateChoir(await headers(), id, request));
}

export async function reloadChoir(id: string) {
  return adminAction(async () => ownerChoir(await headers(), id));
}
