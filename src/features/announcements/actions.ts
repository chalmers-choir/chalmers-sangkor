"use server";

import { headers } from "next/headers";

import { adminAction } from "@/lib/admin-http";

import {
  createAnnouncement,
  deleteAnnouncement,
  mutateAnnouncement,
  ownerAnnouncement,
} from "./server";

export type AnnouncementRequest = {
  operation: "save" | "publish" | "refresh" | "hide" | "show";
  expected: number;
  content?: unknown;
};

export async function announcementAction(
  id: string,
  request: AnnouncementRequest,
) {
  return adminAction(async () =>
    mutateAnnouncement(await headers(), id, request),
  );
}

export async function reloadAnnouncement(id: string) {
  return adminAction(async () => ownerAnnouncement(await headers(), id));
}

export async function createAnnouncementAction(input: {
  title: string;
  slug: string;
}) {
  return adminAction(async () => createAnnouncement(await headers(), input));
}

export async function deleteAnnouncementAction(id: string, expected: number) {
  return adminAction(async () =>
    deleteAnnouncement(await headers(), id, { expected }),
  );
}
