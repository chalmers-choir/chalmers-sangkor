"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { initializeSite } from "./setup";

export function InitialSetup() {
  const [error, action, pending] = useActionState(initializeSite, null);
  return (
    <section className="rounded-3xl border border-[#e0e3d9] bg-white p-6 sm:p-8">
      <h2 className="font-heading text-xl font-semibold">Kom igång</h2>
      <p className="my-4">
        Kontaktuppgifter saknas. Importera webbplatsens ursprungliga bilder och
        publicera det innehåll som saknas. Befintliga sidor och utkast bevaras.
      </p>
      <form action={action}>
        <Button type="submit" disabled={pending}>
          {pending ? "Importerar…" : "Importera och publicera"}
        </Button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
