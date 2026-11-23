"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";

import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void fetch("/api/admin/session/", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok || cancelled) return;
        const { actor } = (await response.json()) as {
          actor: { id: string; name: string };
        };
        posthog.identify(actor.id, { name: actor.name });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (pathname.replace(/\/$/, "") === "/admin/login") return null;

  async function logOut() {
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/admin/sign-out/", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");

      posthog.capture("admin_signed_out");
      posthog.reset();
      router.replace("/admin/login/");
      router.refresh();
    } catch {
      setPending(false);
      setError(true);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {error && (
        <p role="alert" className="text-sm">
          Det gick inte att logga ut. Försök igen.
        </p>
      )}
      <Button
        variant="outline"
        size="sm"
        className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
        disabled={pending}
        onClick={logOut}
      >
        {pending ? "Loggar ut…" : "Logga ut"}
      </Button>
    </div>
  );
}
