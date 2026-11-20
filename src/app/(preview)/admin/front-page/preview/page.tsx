import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerFrontPage } from "@/features/front-page/server";
import { AdminAccessError } from "@/lib/auth/server";
import { HomePage } from "@/features/front-page/HomePage";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const instant = false;

export const metadata: Metadata = {
  title: "Förhandsvisning av startsidan",
  robots: { index: false, follow: false, nocache: true },
};

export default async function FrontPagePreview() {
  const state = await ownerFrontPage(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <aside className="front-page-preview-notice">
        <strong>Förhandsvisning · Startsida</strong>
        <p>
          Sparat utkast, version {state.version}. Övrigt innehåll är publicerat.
        </p>
        <Link href="/admin/front-page/">Tillbaka till redigeringen</Link>
      </aside>
      <SiteHeader />
      <main id="main">
        <HomePage content={state.working} preview />
      </main>
      <SiteFooter />
    </>
  );
}
