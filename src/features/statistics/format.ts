const numbers = new Intl.NumberFormat("sv-SE");
// The dates are already days in Sweden.
const dates = new Intl.DateTimeFormat("sv-SE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function formatNumber(value: number) {
  return numbers.format(value);
}

/** "3 nov." for one day, "3 nov. – 9 nov." for several. */
export function formatDays(first: string, last: string) {
  return [...new Set([first, last])]
    .map((date) => dates.format(new Date(date)))
    .join(" – ");
}
