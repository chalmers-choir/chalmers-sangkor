import {
  frontPageContract,
  frontPageId,
} from "../src/features/front-page/contract";
import { aboutContract, aboutId } from "../src/features/about/contract";
import { originalAbout } from "../src/features/about/seed";
import { originalFrontPage } from "../src/features/front-page/seed";
import { importHeroImage } from "./import-hero-image";
import { faqsContract, faqsId } from "../src/features/faqs/contract";
import { originalFaqs } from "../src/features/faqs/seed";
import { choirContract } from "../src/features/choirs/contract";
import { originalChoirs } from "../src/features/choirs/seed";
import { importChoirImages } from "./import-choir-images";
import {
  contactsPageContract,
  contactsId,
} from "../src/features/contacts/contract";
import { originalContactsPage } from "../src/features/contacts/seed";
import {
  recruitmentContract,
  recruitmentId,
} from "../src/features/recruitment/contract";
import { originalRecruitment } from "../src/features/recruitment/seed";
import { eq } from "drizzle-orm";
import { concerts, performances, publicationUnits } from "../src/db/schema";
import { createDatabase } from "../src/db/client";
import { publicationStore } from "../src/lib/publication/store";
import { concertContract, concertId } from "../src/features/concerts/contract";
import { originalConcert } from "../src/features/concerts/seed";
import { importConcertImage } from "./import-concert-image";

const { db, close } = createDatabase(process.env.DATABASE_URL!);
try {
  const existing = await db.select().from(publicationUnits);
  const ids = new Set(existing.map((unit) => unit.id));
  // Legacy concert snapshots still need their explicit image-address migration.
  const hasLegacyConcertImage = existing.some(
    (unit) =>
      unit.kind === "concert" &&
      [unit.working, unit.current, unit.previous].some(
        (snapshot) =>
          snapshot &&
          typeof snapshot === "object" &&
          "image" in snapshot &&
          snapshot.image === "/images/christmas-concert.webp",
      ),
  );
  if (!ids.has(concertId) || hasLegacyConcertImage)
    await importConcertImage(db);
  const missingChoirs = originalChoirs.filter(
    (choir) => !ids.has(`choir:${choir.id}`),
  );
  if (missingChoirs.length)
    await importChoirImages(
      db,
      missingChoirs.map((choir) => choir.id),
    );
  if (!ids.has(frontPageId)) await importHeroImage(db);
  await publicationStore(db, "about", aboutContract).import(
    aboutId,
    originalAbout,
    true,
    ["/om-oss/"],
  );
  await publicationStore(db, "front-page", frontPageContract).import(
    frontPageId,
    originalFrontPage,
    true,
    ["/"],
  );
  const choirPublications = publicationStore(db, "choir", choirContract);
  for (const choir of originalChoirs) {
    const id = `choir:${choir.id}`;
    await choirPublications.import(id, choir.content, true, [
      "/",
      "/om-oss/",
      `/om-oss/${choir.aboutSlug}/`,
      "/om-oss/kammarkorens-historia/",
      "/om-oss/manskorens-historia/",
      "/om-oss/damkorens-historia/",
      "/sok-till-koren/",
    ]);
    if (!ids.has(id)) continue;
    const state = await choirPublications.read(id);
    if (
      state.working.longDescription.trim() ||
      state.current?.longDescription.trim()
    )
      continue;
    const saved = await choirPublications.save(id, state.version, {
      ...state.working,
      longDescription: choir.content.longDescription,
    });
    if (state.current) await choirPublications.publish(id, saved.version);
    await choirPublications.refresh(id, async (paths) => {
      await db
        .update(publicationUnits)
        .set({
          paths: [...new Set([...paths, `/om-oss/${choir.aboutSlug}/`])],
        })
        .where(eq(publicationUnits.id, id));
    });
  }
  await publicationStore(db, "faqs", faqsContract).import(
    faqsId,
    originalFaqs,
    true,
    ["/sok-till-koren/"],
  );
  await publicationStore(db, "contacts", contactsPageContract).import(
    contactsId,
    originalContactsPage,
    true,
    ["/", "/kontakta-oss/"],
  );
  await publicationStore(db, "recruitment", recruitmentContract).import(
    recruitmentId,
    originalRecruitment,
    true,
    ["/", "/om-oss/", "/sok-till-koren/"],
  );
  await publicationStore(db, "concert", concertContract).import(
    concertId,
    originalConcert,
    true,
    ["/", "/konserter/", "/konserter/julkonsert-2026/"],
  );
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(concerts)
      .values({
        slug: originalConcert.slug,
        title: originalConcert.title,
        description: originalConcert.description,
        venue: originalConcert.venue,
        address: originalConcert.address,
        ticketUrl: originalConcert.ticketUrl,
        imagePath: originalConcert.image,
        imageCredit: originalConcert.imageCredit,
        status: "published",
        publicationUnitId: concertId,
      })
      .onConflictDoNothing()
      .returning({ id: concerts.id });
    if (created)
      await tx.insert(performances).values(
        originalConcert.performances.map((show) => ({
          concertId: created.id,
          startsAt: new Date(show.date),
        })),
      );
    await tx
      .update(concerts)
      .set({ publicationUnitId: concertId })
      .where(eq(concerts.slug, originalConcert.slug));
  });
  console.log(
    "Imported the original concert if absent; existing edits preserved.",
  );
} finally {
  await close();
}
