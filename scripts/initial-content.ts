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
import type { Storage } from "@chalmers-choir/storage";
import { publicationUnits } from "../src/db/schema";
import type { PublicationDatabase } from "../src/lib/publication/store";
import { publicationStore } from "../src/lib/publication/store";
import { isEmptyRichText } from "../src/lib/rich-text/document";

export async function importInitialContent(
  db: PublicationDatabase,
  {
    repairLegacyDescriptions = false,
    objects,
  }: { repairLegacyDescriptions?: boolean; objects?: Storage } = {},
) {
  const existing = await db
    .select({ id: publicationUnits.id })
    .from(publicationUnits);
  const ids = new Set(existing.map((unit) => unit.id));
  const missingChoirs = originalChoirs.filter(
    (choir) => !ids.has(`choir:${choir.id}`),
  );
  if (missingChoirs.length)
    await importChoirImages(
      db,
      missingChoirs.map((choir) => choir.id),
      objects,
    );
  if (!ids.has(frontPageId)) await importHeroImage(db, objects);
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
    if (!repairLegacyDescriptions || !ids.has(id)) continue;
    const state = await choirPublications.read(id);
    const described = [state.working, state.current].some(
      (content) => content && !isEmptyRichText(content.longDescription),
    );
    if (described) continue;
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
  await publicationStore(db, "recruitment", recruitmentContract).import(
    recruitmentId,
    originalRecruitment,
    true,
    ["/", "/om-oss/", "/sok-till-koren/"],
  );
  // The overview offers setup until contacts exist. Keep retries available after partial imports.
  await publicationStore(db, "contacts", contactsPageContract).import(
    contactsId,
    originalContactsPage,
    true,
    ["/", "/kontakta-oss/"],
  );
}
