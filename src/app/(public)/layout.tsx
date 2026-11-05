import { readPublishedBanner } from "@/lib/banner/server";
import { TemporaryBanner } from "@/components/TemporaryBanner";
import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const banner = await readPublishedBanner();
  return (
    <>
      <NavigationPrefetch />
      {banner && <TemporaryBanner banner={banner} />}
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
