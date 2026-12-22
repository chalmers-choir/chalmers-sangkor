import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const text = z.string().trim().min(1);
const notes = z.object({
  summary: text,
  changes: z.array(z.object({ title: text, description: text })).min(1),
});
const release = z.object({
  version: text,
  date: z.iso.date(),
  locales: z.object({ sv: notes, en: notes }),
});

export type Release = z.infer<typeof release>;

export function readReleases() {
  const directory = join(process.cwd(), "releases");
  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      const entry = release.parse(
        JSON.parse(readFileSync(join(directory, file), "utf8")),
      );
      if (file !== `v${entry.version}.json`)
        throw new Error(`Release version mismatch in ${file}`);
      return entry;
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.version.localeCompare(a.version, "en", { numeric: true }),
    );
}
