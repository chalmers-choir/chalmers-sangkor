import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowUpRight, BarChart3 } from "lucide-react";

import { PublicationError } from "@/lib/publication/store";
import { AdminLink } from "@/components/admin/AdminLink";
import { WhatsNew } from "@/features/changelog/WhatsNew";
import { readReleases } from "@/features/changelog/releases";
import { LuciaSwitch } from "@/features/contacts/LuciaSwitch";
import { ownerContacts } from "@/features/contacts/server";
import { formatNumber } from "@/features/statistics/format";
import { ownerStatistics } from "@/features/statistics/server";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

import { InitialSetup } from "./InitialSetup";

function StatisticsCard({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#e0e3d9] bg-white p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-[#edf2e8] text-[#526e55]">
          <BarChart3 size={21} aria-hidden="true" />
        </span>
        <h2 className="font-heading text-xl font-semibold">Statistik</h2>
      </div>
      <div className="mt-5 text-sm leading-6 text-[#697469]">{children}</div>
    </section>
  );
}

async function StatisticsSummary() {
  const result = await ownerStatistics(await headers(), "month");
  if (result.status !== "ready")
    return (
      <StatisticsCard>
        {result.status === "failed"
          ? "Statistiken kunde inte hämtas. Försök igen om en stund."
          : "Statistiken är inte ansluten än."}
      </StatisticsCard>
    );

  const { visitors, views } = result.statistics.current;
  return (
    <StatisticsCard>
      <p>
        <strong className="block font-heading text-4xl font-semibold text-[#20251f]">
          {formatNumber(visitors)}
        </strong>
        besökare och {formatNumber(views)} sidvisningar de senaste 30 dagarna
      </p>
      <AdminLink
        href="/admin/statistics/"
        className="mt-4 inline-block font-medium text-[#526e55] underline underline-offset-4"
      >
        Visa statistiken
      </AdminLink>
    </StatisticsCard>
  );
}

export default async function AdminPage() {
  const owner = await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  const contacts = await ownerContacts(await headers()).catch((error) => {
    if (error instanceof PublicationError && error.status === 404) return null;
    throw error;
  });

  const { current: sv } = readReleases("sv");
  const { current: en } = readReleases("en");
  const currentRelease = sv && en ? { sv, en } : undefined;

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
        Översikt
      </h1>
      <p className="mt-2 text-[#697469]">
        Här får du en överblick över webbplatsen.
      </p>
      <WhatsNew current={currentRelease} ownerId={owner.actorId} />
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {contacts ? <LuciaSwitch initial={contacts} /> : <InitialSetup />}
        <Suspense
          fallback={
            <StatisticsCard>
              <p role="status">Hämtar statistiken…</p>
            </StatisticsCard>
          }
        >
          <StatisticsSummary />
        </Suspense>
      </div>
      <h2 className="mt-10 font-heading text-2xl font-semibold">Gå vidare</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          [
            "Startsida",
            "/admin/front-page/",
            "Redigera webbplatsens första sida",
          ],
          [
            "Sidor",
            "/admin/pages/",
            "Om kören, delkörerna och tillfälliga sidor",
          ],
          ["Bilder", "/admin/images/", "Öppna bildbiblioteket"],
        ].map(([name, href, description]) => (
          <AdminLink
            key={href}
            href={href}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#e0e3d9] bg-white p-5 hover:border-[#aabbaa]"
          >
            <span>
              <strong className="block text-sm">{name}</strong>
              <span className="mt-1 block text-xs text-[#697469]">
                {description}
              </span>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </AdminLink>
        ))}
      </div>
    </section>
  );
}
