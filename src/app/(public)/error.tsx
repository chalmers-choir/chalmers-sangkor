"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

import { PageTransition } from "@/components/PageTransition";
import { Button } from "@/components/ui/button";
import { browserErrors } from "@/lib/browser-errors";

/** Shown inside the site's header and footer. */
export default function PublicError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => browserErrors.report(error), [error]);

  return (
    <PageTransition pageKey="error">
      <section className="container section not-found">
        <span className="context-label">Något gick fel</span>
        <h1>Här kom vi av oss.</h1>
        <p>
          Sidan kunde inte visas just nu. Försök igen om en liten stund, så tar
          vi det från början.
        </p>
        <div className="action-row">
          <Button size="lg" className="action-link" onClick={() => retry()}>
            Försök igen
            <RotateCw size={18} aria-hidden="true" />
          </Button>
          <Link href="/" className="text-link">
            Till startsidan
          </Link>
        </div>
      </section>
    </PageTransition>
  );
}
