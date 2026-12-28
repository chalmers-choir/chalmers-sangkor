import { storage } from "@chalmers-choir/storage";
import { createDatabase } from "../src/db/client";
import { importInitialContent } from "./initial-content";

// The shared DEV reset runs inside the migration container with a private network endpoint.
function demoStorage() {
  const env = process.env;
  if (
    env.ENVIRONMENT !== "development" ||
    env.S3_ENDPOINT !== "http://csk-dev-garage:3900" ||
    env.S3_BUCKET !== "chalmers-sangkor" ||
    env.S3_REGION !== "garage"
  )
    throw new Error(
      "The demo reset requires the scoped shared development bucket.",
    );
  return storage(env);
}
const objects = process.argv.includes("--dev-reset")
  ? demoStorage()
  : undefined;

const { db, close } = createDatabase(process.env.DATABASE_URL!);
try {
  await importInitialContent(db, { repairLegacyDescriptions: true, objects });
  console.log("Imported missing content; existing edits preserved.");
} finally {
  await close();
}
