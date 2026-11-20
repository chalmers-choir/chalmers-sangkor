"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";

import { mutateConcert, type ConcertRequest } from "./server";

export async function concertAction(request: ConcertRequest) {
  return adminAction(async () => mutateConcert(await headers(), request));
}
