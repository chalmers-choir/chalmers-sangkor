import { createDatabase } from "../src/db/client";
import { importInitialContent } from "./initial-content";

const { db, close } = createDatabase(process.env.DATABASE_URL!);
try {
  await importInitialContent(db, { repairLegacyDescriptions: true });
  console.log("Imported missing content; existing edits preserved.");
} finally {
  await close();
}
