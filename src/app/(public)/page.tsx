import type { Metadata } from "next";
import { HomePage } from "@/components/HomePage";
import { readPublishedFrontPage } from "@/lib/front-page/server";
export const metadata: Metadata = { alternates: { canonical: "/" } };
export default async function Home() {
  const content = await readPublishedFrontPage();
  return content && <HomePage content={content} />;
}
