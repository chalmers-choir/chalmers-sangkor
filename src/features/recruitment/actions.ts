"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";
import type { PublicationRequest } from "@/lib/publication/editor";

import { mutateRecruitment, ownerRecruitment } from "./server";

export async function recruitmentAction(request: PublicationRequest) {
  return adminAction(async () => mutateRecruitment(await headers(), request));
}

export async function reloadRecruitment() {
  return adminAction(async () => ownerRecruitment(await headers()));
}
