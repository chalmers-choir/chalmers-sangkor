/** Whole weeks where a bar in the chart is a week. */
export const periods = {
  week: { label: "7 dagar", days: 7, barDays: 1 },
  month: { label: "30 dagar", days: 30, barDays: 1 },
  quarter: { label: "3 månader", days: 13 * 7, barDays: 7 },
  year: { label: "1 år", days: 52 * 7, barDays: 7 },
} as const;

export type Period = keyof typeof periods;

/** The period from the address, or a month when it is missing or unknown. */
export function parsePeriod(value: unknown): Period {
  return typeof value === "string" && Object.hasOwn(periods, value)
    ? (value as Period)
    : "month";
}
