import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";

import { createDatabase } from "../../src/db/client";
import { adminActor } from "../../src/db/schema";
import { mutateAbout, ownerAbout } from "../../src/features/about/server";
import {
  createAnnouncement,
  deleteAnnouncement,
  mutateAnnouncement,
  ownerAnnouncement,
} from "../../src/features/announcements/server";
import { mutateBanner, ownerBanner } from "../../src/features/banner/server";
import { mutateChoir, ownerChoir } from "../../src/features/choirs/server";
import {
  mutateContacts,
  ownerContacts,
} from "../../src/features/contacts/server";
import { mutateFaqs, ownerFaqs } from "../../src/features/faqs/server";
import {
  mutateFrontPage,
  ownerFrontPage,
} from "../../src/features/front-page/server";
import {
  mutateRecruitment,
  ownerRecruitment,
} from "../../src/features/recruitment/server";
import { ownerStatistics } from "../../src/features/statistics/server";
import { startSession } from "../../src/lib/auth/credentials";
import { sessionCookie } from "../../src/lib/auth/cookie-settings";
import { requireDisposableDatabase } from "./disposable";

requireDisposableDatabase();

// The proxy turns strangers away before a Server Action runs. These call the
// functions behind the actions directly, so each one must check for itself.
const publish = { operation: "publish", expected: 1 };
const id = randomUUID();
const operations: Record<string, (headers: Headers) => Promise<unknown>> = {
  ownerAbout,
  mutateAbout: (headers) => mutateAbout(headers, publish),
  ownerAnnouncement: (headers) => ownerAnnouncement(headers, id),
  mutateAnnouncement: (headers) => mutateAnnouncement(headers, id, publish),
  createAnnouncement: (headers) =>
    createAnnouncement(headers, { title: "Test", slug: "test" }),
  deleteAnnouncement: (headers) =>
    deleteAnnouncement(headers, id, { expected: 1 }),
  ownerBanner,
  mutateBanner: (headers) => mutateBanner(headers, publish),
  ownerChoir: (headers) => ownerChoir(headers, "kk"),
  mutateChoir: (headers) => mutateChoir(headers, "kk", publish),
  ownerContacts,
  mutateContacts: (headers) => mutateContacts(headers, publish),
  ownerFaqs,
  mutateFaqs: (headers) => mutateFaqs(headers, publish),
  ownerFrontPage,
  mutateFrontPage: (headers) => mutateFrontPage(headers, publish),
  ownerRecruitment,
  mutateRecruitment: (headers) => mutateRecruitment(headers, publish),
  ownerStatistics: (headers) => ownerStatistics(headers, "month"),
};

async function withoutPermission() {
  const { db, close } = createDatabase(process.env.DATABASE_URL!);
  try {
    const [actor] = await db
      .insert(adminActor)
      .values({
        providerIssuer: "test:non-owner",
        providerSubject: randomUUID(),
        displayName: "Test non-owner",
      })
      .returning({ id: adminActor.id });
    const { token, expiresAt } = await startSession(db, actor.id);
    return new Headers({
      cookie: sessionCookie(token, expiresAt).split(";")[0],
    });
  } finally {
    await close();
  }
}

test("every content read and write refuses a missing session", async () => {
  for (const [name, run] of Object.entries(operations))
    expect(
      await run(new Headers()).catch((error) => error),
      name,
    ).toMatchObject({ status: 401 });
});

test("every content read and write refuses a session without website permission", async () => {
  const headers = await withoutPermission();

  for (const [name, run] of Object.entries(operations))
    expect(await run(headers).catch((error) => error), name).toMatchObject({
      status: 403,
    });
});
