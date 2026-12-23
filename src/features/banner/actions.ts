"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateBanner, ownerBanner } from "./server";

export async function bannerAction(request: PublicationRequest) {
  return adminAction(async () => mutateBanner(await headers(), request));
}

export async function reloadBanner() {
  return adminAction(async () =>
    ownerBanner(await headers(), { initialize: false }),
  );
}
