"use client";

import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";

/** Shown inside the admin navigation. Next.js has already logged the error. */
export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <AdminPanel
      title="Sidan kunde inte visas"
      description="Något gick fel. Försök igen om en stund. Det du redan har sparat finns kvar."
    >
      <Button onClick={() => retry()}>Försök igen</Button>
    </AdminPanel>
  );
}
