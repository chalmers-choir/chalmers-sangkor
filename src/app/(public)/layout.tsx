import { readPublishedBanner } from "@/features/banner/server";
import { TemporaryBanner } from "@/features/banner/TemporaryBanner";
import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import { SiteHeader } from "@/components/SiteHeader";
import { PublicAnalytics } from "@/components/PublicAnalytics";
import { SiteFooter } from "@/components/SiteFooter";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const banner = await readPublishedBanner();
  return (
    <>
      <PublicAnalytics />
      <NavigationPrefetch />
      {banner && <TemporaryBanner banner={banner} />}
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
