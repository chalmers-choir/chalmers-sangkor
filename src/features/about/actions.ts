"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateAbout, ownerAbout } from "./server";

export async function aboutAction(request: PublicationRequest) {
  return adminAction(async () => mutateAbout(await headers(), request));
}

export async function reloadAbout() {
  return ownerAbout(await headers());
}
