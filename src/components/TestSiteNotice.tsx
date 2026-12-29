import { connection } from "next/server";
import { Suspense } from "react";

import { site } from "@/content/site";
import { websiteRuntime } from "@/lib/runtime";

/** Tells visitors who end up on staging or dev that the site isn't the real one. */
export function TestSiteNotice() {
  return (
    <Suspense fallback={null}>
      <RuntimeNotice />
    </Suspense>
  );
}

async function RuntimeNotice() {
  // One image runs in every environment, so wait for a request.
  await connection();
  const { reportedEnvironment: environment, frameworkDevelopment: isLocal } =
    websiteRuntime();
  if (!environment || environment === "production" || isLocal) return null;

  return (
    <aside className="test-site-notice" aria-label="Testsida">
      <p>Det här är en testsida. Inget här är på riktigt.</p>
      <a href={site.url}>Gå till den riktiga sidan</a>
    </aside>
  );
}
