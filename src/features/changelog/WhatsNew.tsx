"use client";

import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

const releases = [
  {
    version: "0.0.7-beta.1",
    date: "20 december 2026",
    summary: "Du kan nu lägga in webbplatsens första innehåll från översikten.",
    sections: [
      {
        heading: "Kom igång",
        body: "Om kontaktuppgifterna saknas visas knappen Importera och publicera på översikten. Den lägger in webbplatsens ursprungliga bilder och publicerar det innehåll som saknas. Befintliga sidor och utkast bevaras.",
        restricted: false,
      },
    ],
  },
  {
    version: "0.0.3",
    date: "18 december 2026",
    summary: "Bilderna lagras nu hos körens egen lagringstjänst.",
    sections: [
      {
        heading: "Bilder",
        body: "Du laddar upp bilder som tidigare. Bilden skickas direkt till lagringen och kontrolleras med en gång, så den blir klar snabbare.",
        restricted: false,
      },
    ],
  },
  {
    version: "0.0.1",
    date: "18 december 2026",
    summary:
      "Redigera körsidor, publicera tillfälliga nyheter och håll startsidan aktuell.",
    sections: [
      {
        heading: "Startsida och sidor",
        body: "Redigera startsidan, presentationen av Chalmers Sångkör och delkörernas sidor. Lägg till rubriker, länkar, citat och bilder. Förhandsgranska innan du publicerar.",
        restricted: false,
      },
      {
        heading: "Aktuellt",
        body: "Skapa en tillfällig sida med egen adress och välj hur länge den ska synas under Aktuellt. Använd en tillfällig banner för korta meddelanden.",
        restricted: false,
      },
      {
        heading: "Bilder",
        body: "Återanvänd bilder från bildbiblioteket. Anpassa alternativtext och fotografens namn efter var bilden visas.",
        restricted: false,
      },
      {
        heading: "Rekrytering och kontakt",
        body: "Uppdatera nästa rekryteringsomgång, vanliga frågor och kontaktuppgifter. Växla till Lucia-varianten för kontaktuppgifterna från översikten.",
        restricted: false,
      },
      {
        heading: "Konserter",
        body: "Ändra konsertuppgifter och föreställningar i Bookie. Webbplatsen hämtar publicerade konserter därifrån och länkar vidare till biljettbokningen.",
        restricted: false,
      },
    ],
  },
] as const;
const current = releases[0];

function hasRead(key: string) {
  try {
    return localStorage.getItem(key) === current.version;
  } catch {
    return false;
  }
}
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}
export function WhatsNew({ ownerId }: { ownerId: string }) {
  const key = `website:news:${ownerId}`;
  const previouslyRead = useSyncExternalStore(
    subscribe,
    () => hasRead(key),
    () => true,
  );
  const [dismissed, setDismissed] = useState(false);
  const seen = previouslyRead || dismissed;
  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(key, current.version);
    } catch {
      /* Keep the summary dismissed until the page closes. */
    }
  }
  return (
    <section
      aria-label="Nytt på webbplatsen"
      className="mt-6 rounded-2xl border border-[#dedfd6] bg-[#fafaf7] px-5 relative text-sm"
    >
      <details
        onToggle={(event) => {
          if (event.currentTarget.open) dismiss();
        }}
      >
        <summary className="cursor-pointer py-3 pr-10 font-semibold focus-visible:outline-2">
          {!seen && (
            <span className="mr-2 inline-block size-2 rounded-full bg-[#526e55]">
              <span className="sr-only">Oläst</span>
            </span>
          )}
          Nytt på webbplatsen{" "}
          <span className="ml-1 whitespace-nowrap text-xs font-normal">
            v{current.version} · Beta
          </span>
        </summary>
        {releases.map((release) => (
          <article
            key={release.version}
            className="max-w-prose space-y-3 border-t py-4 leading-6"
          >
            <h2 className="font-semibold">
              v{release.version} · {release.date}
            </h2>
            {release.sections.map((section) => (
              <div key={section.heading}>
                <h3 className="font-semibold">{section.heading}</h3>
                <p>{section.body}</p>
              </div>
            ))}
          </article>
        ))}
      </details>
      {!seen && (
        <>
          <p className="max-w-prose pb-4 leading-6">{current.summary}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1 right-2"
            aria-label="Dölj sammanfattningen"
            onClick={dismiss}
          >
            <X aria-hidden="true" />
          </Button>
        </>
      )}
    </section>
  );
}
