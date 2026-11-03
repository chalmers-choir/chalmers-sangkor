import { NavigationPrefetch } from "@/components/NavigationPrefetch";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { site } from "@/content/site";
import "./globals.css";

const display = localFont({
  src: "../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2",
  variable: "--font-display",
  display: "swap",
  weight: "200 800",
});
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  variable: "--font-body",
  display: "swap",
  weight: "100 1000",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Chalmers Sångkör – Sång och gemenskap sedan 1870",
    template: "%s | Chalmers Sångkör",
  },
  description:
    "Tre körer, över hundra röster och en gemenskap sedan 1870. Upplev våra konserter, boka ett framträdande eller hitta din plats i Chalmers Sångkör.",
  openGraph: {
    type: "website",
    locale: "sv_SE",
    siteName: site.name,
    title: site.name,
    description: "Sång och gemenskap sedan 1870.",
    images: [
      {
        url: "/images/choir-outdoors.webp",
        width: 1600,
        height: 1067,
        alt: "Chalmers Sångkör sjunger tillsammans utomhus.",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="sv"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${sans.variable}`}
    >
      <body>
        <a className="skip-link" href="#main">
          Hoppa till innehållet
        </a>
        <noscript>
          <style>{`.blur-text span { opacity: 1 !important; filter: none !important; transform: none !important; }`}</style>
        </noscript>
        <NavigationPrefetch />
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
