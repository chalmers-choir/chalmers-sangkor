"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

export function HubSignInForm({
  returnTo,
  automatic,
}: {
  returnTo: string;
  automatic: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (!automatic || submitted.current) return;
    submitted.current = true;

    // Returning from Hub with Back should offer the code form.
    const login = new URL(window.location.href);
    login.searchParams.set("hub", "manual");
    window.history.replaceState(window.history.state, "", login);
    form.current?.requestSubmit();
  }, [automatic]);

  return (
    <form ref={form} method="post" action="/api/admin/oidc/sign-in/">
      <input type="hidden" name="returnTo" value={returnTo} />
      {automatic && <p role="status">Ansluter till CSK Hub…</p>}
      <Button type="submit">Logga in med CSK Hub</Button>
    </form>
  );
}
