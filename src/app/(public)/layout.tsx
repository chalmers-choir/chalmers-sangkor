import { connection } from "next/server";
import { Suspense } from "react";

import { readPublishedBanner } from "@/features/banner/server";
import { TemporaryBanner } from "@/features/banner/TemporaryBanner";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import { SiteHeader } from "@/components/SiteHeader";
import { PublicAnalytics } from "@/components/PublicAnalytics";
import { SiteFooter } from "@/components/SiteFooter";
import { TestSiteNotice } from "@/components/TestSiteNotice";
import { log } from "@/lib/log";

async function RuntimeHeader() {
  await connection();
  const banner = await readPublishedBanner().catch((error: unknown) => {
    // The page below shows the error. Without this, it would replace the header and footer too.
    log.error("banner.not_read", { err: error });
    return null;
  });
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
      <TestSiteNotice />
      <Suspense fallback={null}>
        <RuntimeHeader />
      </Suspense>
      <SiteHeader badge={<EnvironmentBadge />} />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
