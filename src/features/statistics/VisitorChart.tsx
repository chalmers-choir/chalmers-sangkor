import { formatDays, formatNumber } from "./format";

type Day = { date: string; visitors: number; views: number };

/** Sums consecutive days, so a long period has weeks instead of hair-thin bars. */
function toBars(days: Day[], barDays: number) {
  return Array.from({ length: Math.ceil(days.length / barDays) }, (_, at) => {
    const part = days.slice(at * barDays, (at + 1) * barDays);
    return {
      label: formatDays(part[0].date, part.at(-1)!.date),
      visitors: part.reduce((sum, { visitors }) => sum + visitors, 0),
      views: part.reduce((sum, { views }) => sum + views, 0),
    };
  });
}

/** A round number at or above the highest bar, that is even so its half is whole too. */
function axisTop(highest: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(highest, 1)));
  const step = [1, 2, 4, 6, 8, 10].find((size) => size * magnitude >= highest)!;
  return Math.max(2, step * magnitude);
}

/** Keeps the tooltip inside the chart at both ends. */
function tooltipSide(at: number, bars: number) {
  if (at < bars / 4) return "left-0";
  if (at >= (bars * 3) / 4) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

export function VisitorChart({
  days,
  barDays,
}: {
  days: Day[];
  barDays: number;
}) {
  const bars = toBars(days, barDays);
  const top = axisTop(Math.max(...bars.map(({ visitors }) => visitors)));

  return (
    <>
      <div className="mt-6 flex gap-3 text-xs text-[#697469]">
        <div
          aria-hidden="true"
          className="flex h-52 flex-col justify-between text-right tabular-nums"
        >
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="-my-2 leading-4">
              {formatNumber(value)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52">
            <div
              aria-hidden="true"
              className="absolute inset-0 flex flex-col justify-between"
            >
              <hr className="border-[#edf0eb]" />
              <hr className="border-[#edf0eb]" />
              <hr className="border-[#c9cfc5]" />
            </div>
            <ol
              aria-label="Besökare över tid"
              className="absolute inset-0 flex items-stretch"
            >
              {bars.map(({ label, visitors, views }, at) => (
                <li
                  key={label}
                  aria-label={`${label}: ${formatNumber(visitors)} besökare, ${formatNumber(views)} sidvisningar`}
                  className="group relative flex flex-1 items-end justify-center px-px"
                >
                  <span
                    className="block w-full max-w-6 rounded-t-[4px] bg-[#526e55] group-hover:bg-[#293e31]"
                    style={{ height: `${(visitors / top) * 100}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg border border-[#e0e3d9] bg-white px-3 py-2 whitespace-nowrap shadow-sm group-hover:block ${tooltipSide(at, bars.length)}`}
                  >
                    <strong className="block text-sm text-[#20251f]">
                      {formatNumber(visitors)} besökare
                    </strong>
                    {formatNumber(views)} sidvisningar
                    <span className="block">{label}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between">
            <span>{bars[0].label}</span>
            <span>{bars.at(-1)!.label}</span>
          </div>
        </div>
      </div>
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer text-[#526e55]">
          Visa som tabell
        </summary>
        <table className="mt-3 w-full tabular-nums">
          <thead className="text-left text-xs text-[#697469]">
            <tr>
              <th className="py-1 font-medium">
                {barDays === 1 ? "Dag" : "Vecka"}
              </th>
              <th className="py-1 text-right font-medium">Besökare</th>
              <th className="py-1 text-right font-medium">Sidvisningar</th>
            </tr>
          </thead>
          <tbody>
            {bars.map(({ label, visitors, views }) => (
              <tr key={label} className="border-t border-[#edf0eb]">
                <td className="py-1.5">{label}</td>
                <td className="py-1.5 text-right">{formatNumber(visitors)}</td>
                <td className="py-1.5 text-right">{formatNumber(views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
