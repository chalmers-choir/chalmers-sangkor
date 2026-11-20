export function stockholmInput(date: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(date));
  const get = (key: string) => parts.find((part) => part.type === key)!.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Resolve Swedish wall-clock input to an instant; reject skipped spring times.
 * On the autumn repeated hour, choose its first occurrence. */
export function stockholmDate(input: string) {
  for (const offset of ["+02:00", "+01:00"]) {
    const date = `${input}:00${offset}`;
    if (Number.isFinite(Date.parse(date)) && stockholmInput(date) === input)
      return date;
  }
  return input; // The typed server contract rejects unresolved/nonexistent local times.
}

export function performanceSummary(performances: { date: string }[]) {
  const count = performances.length;
  const number =
    ["", "En", "Två", "Tre", "Fyra", "Fem"][count] ?? String(count);
  const days = performances.map((show) =>
    stockholmInput(show.date).slice(0, 10),
  );
  const year = Number(days[0].slice(0, 4));
  const advent = new Date(Date.UTC(year, 10, 27));
  while (advent.getUTCDay() !== 0) advent.setUTCDate(advent.getUTCDate() + 1);
  const inAdventWeekend = days.every((day) => {
    const difference =
      (advent.getTime() - Date.parse(`${day}T00:00:00Z`)) / 86400000;
    return difference >= 0 && difference <= 2;
  });
  return `${number} ${count === 1 ? "föreställning" : "föreställningar"}${inAdventWeekend ? " under adventshelgen" : ""}`;
}
