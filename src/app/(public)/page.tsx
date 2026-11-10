import { Suspense } from "react";
import type { Metadata } from "next";
import { HomePage } from "@/components/HomePage";
import { readPublishedFrontPage } from "@/lib/front-page/server";
export const metadata: Metadata = { alternates: { canonical: "/" } };
async function Home() {
  const content = await readPublishedFrontPage();
  return content && <HomePage content={content} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <Home />
    </Suspense>
  );
}
