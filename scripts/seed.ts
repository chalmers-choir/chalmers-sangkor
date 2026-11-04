import { contactsContract, contactsId } from "../src/lib/contacts/contract";
import { originalContacts } from "../src/content/contacts-import";
import {
  recruitmentContract,
  recruitmentId,
} from "../src/lib/recruitment/contract";
import { originalRecruitment } from "../src/content/recruitment-import";
import { eq } from "drizzle-orm";
import { concerts, performances } from "../src/db/schema";
import { createDatabase } from "../src/db/client";
import { publicationStore } from "../src/lib/publication/store";
import { concertContract, concertId } from "../src/lib/concerts/contract";
import { originalConcert } from "../src/content/concert-import";
import { importConcertImage } from "./import-concert-image";
const { db, close } = createDatabase(process.env.DATABASE_URL!);
try {
  await importConcertImage(db);
  await publicationStore(db, "contacts", contactsContract).import(
    contactsId,
    originalContacts,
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
