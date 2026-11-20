"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Attempt = { path: string; body: object };

export function LoginForm({ devSignIn }: { devSignIn: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function signIn({ path, body }: Attempt) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? "Koden är ogiltig, redan använd eller har gått ut."
            : "Inloggningen misslyckades. Försök igen.",
        );
        return;
      }
      const permission = await fetch("/api/admin/session/", {
        cache: "no-store",
      });
      if (permission.status === 403) {
        await fetch("/api/admin/sign-out/", { method: "POST" });
        setError("Kontot saknar behörighet att administrera webbplatsen.");
        return;
      }
      if (!permission.ok) {
        setError("Inloggningen kunde inte bekräftas. Försök igen.");
        return;
      }
      router.replace("/admin/");
      router.refresh();
    } catch {
      setError("Det gick inte att ansluta. Försök igen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form
        method="post"
        action="/api/admin/sign-in/"
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          const code = new FormData(event.currentTarget).get("code");
          void signIn({ path: "/api/admin/sign-in/", body: { code } });
        }}
      >
        <div>
          <label htmlFor="admin-code">Inloggningskod</label>
          <input
            id="admin-code"
            name="code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="XXXX-XXXX-XXXX"
            required
          />
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="admin-button" type="submit" disabled={pending}>
          {pending ? "Loggar in…" : "Logga in"}
        </button>
      </form>
      <p className="admin-help">
        Be den som ansvarar för webbplatsens drift om en ny kod.
      </p>
      {devSignIn && (
        <section
          className="admin-dev-sign-in"
          aria-labelledby="admin-dev-sign-in"
        >
          <h2 id="admin-dev-sign-in">Utvecklingsinloggning</h2>
          <p className="admin-help">Endast lokal utveckling.</p>
          {(["owner", "non-owner"] as const).map((role) => (
            <button
              key={role}
              type="button"
              className="admin-button admin-secondary"
              disabled={pending}
              onClick={() =>
                void signIn({ path: "/api/admin/dev-sign-in/", body: { role } })
              }
            >
              {role === "owner"
                ? "Logga in som ägare"
                : "Logga in utan behörighet"}
            </button>
          ))}
        </section>
      )}
    </>
  );
}
