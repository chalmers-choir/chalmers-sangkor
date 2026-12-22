import type { Release } from "./releases";

export function ReleaseNotes({
  release,
  locale,
}: {
  release: Release;
  locale: "sv" | "en";
}) {
  const notes = release.locales[locale];
  return (
    <div lang={locale} className="space-y-4 leading-relaxed">
      <p className="text-sm text-[#526e55]">
        v{release.version} ·{" "}
        <time dateTime={release.date}>
          {new Intl.DateTimeFormat(locale, {
            dateStyle: "long",
            timeZone: "UTC",
          }).format(new Date(release.date))}
        </time>
      </p>
      <p className="font-medium">{notes.summary}</p>
      {notes.changes.map((change) => (
        <div key={change.title}>
          <h3 className="font-semibold">{change.title}</h3>
          <p>{change.description}</p>
        </div>
      ))}
    </div>
  );
}
