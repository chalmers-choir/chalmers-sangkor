import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AdminLink } from "@/components/admin/AdminLink";
import { readPublishedConcerts } from "@/features/concerts/server";
import { StatisticsReport } from "@/features/statistics/StatisticsReport";
import {
  parsePeriod,
  periods,
  type Period,
} from "@/features/statistics/periods";
import { ownerStatistics } from "@/features/statistics/server";
import { AdminAccessError } from "@/lib/auth/server";

function PeriodLinks({ selected }: { selected: Period }) {
  return (
    <nav aria-label="Period" className="mt-6 flex flex-wrap gap-2">
      {Object.entries(periods).map(([period, { label }]) => (
        <AdminLink
          key={period}
          href={`/admin/statistics/?period=${period}`}
          aria-current={period === selected ? "true" : undefined}
          className="rounded-full border border-[#d8dbd1] px-4 py-2 text-sm hover:bg-[#f3f5ef] aria-current:border-[#293e31] aria-current:bg-[#293e31] aria-current:text-white"
        >
          {label}
        </AdminLink>
      ))}
    </nav>
  );
}

export default async function StatisticsPage({
  searchParams,
}: PageProps<"/admin/statistics">) {
  const period = parsePeriod((await searchParams).period);
  const result = await ownerStatistics(await headers(), period).catch(
    (error) => {
      if (error instanceof AdminAccessError) redirect("/admin/login/");
      throw error;
    },
  );

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
        Statistik
      </h1>
      <p className="mt-2 text-[#697469]">
        Så används webbplatsen. Siffrorna uppdateras var tionde minut.
      </p>
      {result.status === "not-configured" && (
        <p className="mt-8">
          Statistiken är inte ansluten än. Webbansvarig kan ansluta den.
        </p>
      )}
      {result.status === "failed" && (
        <p role="alert" className="mt-8">
          Statistiken kunde inte hämtas. Vänta en halv minut och ladda om sidan.
          Webbplatsen fungerar som vanligt.
        </p>
      )}
      {result.status === "ready" && (
        <>
          <PeriodLinks selected={period} />
          <StatisticsReport
            statistics={result.statistics}
            period={period}
            concertTitles={
              new Map(
                (await readPublishedConcerts()).map(({ slug, title }) => [
                  slug,
                  title,
                ]),
              )
            }
          />
        </>
      )}
    </section>
  );
}
