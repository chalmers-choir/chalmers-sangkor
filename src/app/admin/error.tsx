"use client";

import { useEffect } from "react";

import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Button } from "@/components/ui/button";
import { browserErrors } from "@/lib/browser-errors";

/** Shown inside the admin navigation. */
export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => browserErrors.report(error), [error]);

  return (
    <AdminPanel
      title="Sidan kunde inte visas"
      description="Något gick fel. Försök igen om en stund. Det du redan har sparat finns kvar."
    >
      <Button onClick={() => retry()}>Försök igen</Button>
    </AdminPanel>
  );
}
