import { readPublishedBanner } from "@/lib/banner/server";
import { TemporaryBanner } from "@/components/TemporaryBanner";
import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Suspense } from "react";

async function Banner() {
  const banner = await readPublishedBanner();
  return banner && <TemporaryBanner banner={banner} />;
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
        <Banner />
      </Suspense>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
