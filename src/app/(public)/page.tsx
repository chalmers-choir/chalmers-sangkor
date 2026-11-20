import type { Metadata } from "next";
import { HomePage } from "@/features/front-page/HomePage";
import { readPublishedFrontPage } from "@/features/front-page/server";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const content = await readPublishedFrontPage();
  return content && <HomePage content={content} />;
}
