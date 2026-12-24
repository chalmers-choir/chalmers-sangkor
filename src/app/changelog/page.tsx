import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AdminShell } from "@/components/admin/AdminShell";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { AdminLink } from "@/components/admin/AdminLink";
import { ReleaseNotes } from "@/features/changelog/ReleaseNotes";
import { readReleases } from "@/features/changelog/releases";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

export const instant = false;
export const metadata = {
  title: "Versionshistorik",
  robots: { index: false, follow: false },
};

export default async function Changelog({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError)
      redirect("/admin/login/?returnTo=/changelog/");
    throw error;
  });
  const english = (await searchParams).lang === "en";
  const locale = english ? "en" : "sv";
  return (
    <AdminShell badge={<EnvironmentBadge />}>
      <section lang={locale} className="mx-auto max-w-2xl space-y-8 px-5 py-10">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading text-3xl font-semibold">
            {english ? "Changelog" : "Versionshistorik"}
          </h1>
          <AdminLink
            className="underline underline-offset-4"
            href={english ? "/changelog/" : "/changelog/?lang=en"}
          >
            {english ? "Svenska" : "English"}
          </AdminLink>
        </div>
        {readReleases(locale).history.map((entry) => (
          <article key={entry.version} className="border-t pt-6">
            <h2 className="sr-only">v{entry.version}</h2>
            <ReleaseNotes release={entry} />
          </article>
        ))}
      </section>
    </AdminShell>
  );
}
