import type { ReactNode } from "react";

import { formatNumber } from "./format";
import { periods, type Period } from "./periods";
import type { Statistics } from "./posthog";
import { VisitorChart } from "./VisitorChart";

const pageNames: Record<string, string> = {
  "/": "Startsidan",
  "/konserter/": "Konserter",
  "/om-oss/": "Om kören",
  "/kontakta-oss/": "Boka & kontakta",
  "/sok-till-koren/": "Sjung med oss",
};
const deviceNames: Record<string, string> = {
  Mobile: "Mobil",
  Desktop: "Dator",
  Tablet: "Surfplatta",
};

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-3xl border border-[#e0e3d9] bg-white p-5 sm:p-8">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Explanation({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-sm leading-6 text-[#697469]">{children}</p>;
}

function Total({
  label,
  value,
  previous,
}: {
  label: string;
  value: number;
  previous: number;
}) {
  return (
    <div>
      <dt className="text-sm text-[#697469]">{label}</dt>
      <dd className="mt-1 font-heading text-4xl font-semibold">
        {formatNumber(value)}
      </dd>
      {previous > 0 && (
        <dd className="mt-1 text-sm text-[#697469]">
          {formatNumber(previous)} perioden innan
        </dd>
      )}
    </div>
  );
}

/** Rows of a name and numbers. The first column takes the space that is left. */
function Table({
  columns,
  rows,
}: {
  columns: string[];
  rows: { key: string; name: ReactNode; values: number[] }[];
}) {
  if (!rows.length) return <Explanation>Inget att visa ännu.</Explanation>;

  return (
    <table className="mt-4 w-full text-sm">
      <thead className="align-bottom text-xs text-[#697469]">
        <tr>
          {columns.map((column, at) => (
            <th
              key={column}
              scope="col"
              className={`py-1.5 font-medium ${at ? "pl-3 sm:pl-4 text-right" : "text-left"}`}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, values }) => (
          <tr key={key} className="border-t border-[#edf0eb]">
            <th
              scope="row"
              className="py-2 text-left font-normal wrap-anywhere"
            >
              {name}
            </th>
            {values.map((value, at) => (
              <td
                key={at}
                className="py-2 pl-3 sm:pl-4 text-right tabular-nums"
              >
                {formatNumber(value)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StatisticsReport({
  statistics,
  period,
  concertTitles,
}: {
  statistics: Statistics;
  period: Period;
  concertTitles: ReadonlyMap<string, string>;
}) {
  const { current, previous, days, pages, sources, devices, concerts } =
    statistics;

  function pageName(path: string) {
    const slug = /^\/konserter\/([^/]+)\/$/.exec(path)?.[1];
    return pageNames[path] ?? (slug && concertTitles.get(slug)) ?? path;
  }

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <div className="min-w-0 lg:col-span-2">
        <Card title="Besökare">
          <dl className="mt-5 flex flex-wrap gap-x-14 gap-y-5">
            <Total
              label="Besökare"
              value={current.visitors}
              previous={previous.visitors}
            />
            <Total
              label="Sidvisningar"
              value={current.views}
              previous={previous.views}
            />
          </dl>
          <VisitorChart days={days} barDays={periods[period].barDays} />
          <Explanation>
            En person räknas en gång per dag. Den som kommer tillbaka en annan
            dag räknas igen, eftersom webbplatsen inte känner igen besökare. Den
            som har bett sin webbläsare att inte spåras räknas inte alls.
          </Explanation>
        </Card>
      </div>
      <div className="min-w-0 lg:col-span-2">
        <Card title="Konserter">
          <Explanation>
            Klick på ”Köp biljetter”, på konsertens egen sida och där flera
            konserter visas. Det är inte köpta biljetter. Försäljningen finns i
            Bookie.
          </Explanation>
          <Table
            columns={[
              "Konsert",
              "Visningar",
              "Klick på sidan",
              "Klick i listor",
            ]}
            rows={concerts.map(({ slug, views, pageClicks, listClicks }) => ({
              key: slug,
              name: concertTitles.get(slug) ?? slug,
              values: [views, pageClicks, listClicks],
            }))}
          />
        </Card>
      </div>
      <Card title="Mest besökta sidor">
        <Table
          columns={["Sida", "Besökare", "Sidvisningar"]}
          rows={pages.map(({ path, visitors, views }) => ({
            key: path,
            name: pageName(path),
            values: [visitors, views],
          }))}
        />
      </Card>
      <Card title="Hit kommer besökarna från">
        <Table
          columns={["Webbplats", "Besökare"]}
          rows={sources.map(({ source, visitors }) => ({
            key: source,
            name: source === "$direct" ? "Direkt eller okänt" : source,
            values: [visitors],
          }))}
        />
      </Card>
      <Card title="Ansökan och bokning">
        <Explanation>
          Klick visar intresse. De säger inte hur många som ansökte eller skrev.
        </Explanation>
        <Table
          columns={["Sida", "Sidvisningar", "Klick"]}
          rows={[
            {
              key: "recruitment",
              name: "Sjung med oss: länken till ansökan",
              values: [
                statistics.recruitment.views,
                statistics.recruitment.clicks,
              ],
            },
            {
              key: "booking",
              name: "Boka & kontakta: e-post om bokning",
              values: [statistics.booking.views, statistics.booking.clicks],
            },
          ]}
        />
      </Card>
      <Card title="Enheter">
        <Table
          columns={["Enhet", "Besökare"]}
          rows={devices.map(({ device, visitors }) => ({
            key: device,
            name: deviceNames[device] ?? "Okänd",
            values: [visitors],
          }))}
        />
      </Card>
    </div>
  );
}
