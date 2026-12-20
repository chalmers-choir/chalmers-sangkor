import { connection } from "next/server";
import { Suspense } from "react";

import { readPublishedBanner } from "@/features/banner/server";
import { TemporaryBanner } from "@/features/banner/TemporaryBanner";
import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import { SiteHeader } from "@/components/SiteHeader";
import { PublicAnalytics } from "@/components/PublicAnalytics";
import { SiteFooter } from "@/components/SiteFooter";

async function RuntimeHeader() {
  await connection();
  const banner = await readPublishedBanner();
  // Read the public settings on the server so one image can serve multiple stacks.
  const env = process.env;
  return (
    <>
      <PublicAnalytics
        projectKey={env.NEXT_PUBLIC_POSTHOG_KEY}
        host={env.NEXT_PUBLIC_POSTHOG_HOST}
      />
      {banner && <TemporaryBanner banner={banner} />}
    </>
  );
}

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <NavigationPrefetch />
      <Suspense fallback={null}>
        <RuntimeHeader />
      </Suspense>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
