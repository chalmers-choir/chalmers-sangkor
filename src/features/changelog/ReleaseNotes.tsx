import type { Release } from "./releases";

export function ReleaseNotes({ release }: { release: Release }) {
  const { locale } = release;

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
      <p className="font-medium">{release.summary}</p>
      {release.changes.map((change) => (
        <div key={change.title}>
          <h3 className="font-semibold">{change.title}</h3>
          <p>{change.description}</p>
        </div>
      ))}
    </div>
  );
}
