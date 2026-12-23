"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateFrontPage, ownerFrontPage } from "./server";

export async function frontPageAction(request: PublicationRequest) {
  return adminAction(async () => mutateFrontPage(await headers(), request));
}

export async function reloadFrontPage() {
  return adminAction(async () => ownerFrontPage(await headers()));
}
