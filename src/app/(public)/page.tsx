import type { Metadata } from "next";
import { connection } from "next/server";

import { HomePage } from "@/features/front-page/HomePage";
import { readPublishedFrontPage } from "@/features/front-page/server";

export const instant = false;

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  await connection();
  const content = await readPublishedFrontPage();
  return content && <HomePage content={content} />;
}
