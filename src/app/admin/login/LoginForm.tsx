"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      method="post"
      action="/api/auth/sign-in/email"
      className="admin-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const data = new FormData(event.currentTarget);
        try {
          const response = await fetch("/api/auth/sign-in/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: data.get("email"),
              password: data.get("password"),
            }),
          });
          if (!response.ok) {
            setError(
              response.status === 429
                ? "För många försök. Vänta en stund och försök igen."
                : "Inloggningen misslyckades. Kontrollera e-postadress och lösenord.",
            );
            return;
          }
          const permission = await fetch("/api/admin/session/", {
            cache: "no-store",
          });
          if (permission.status === 403) {
            await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: "{}",
            });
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
      }}
    >
      <div>
        <label htmlFor="admin-email">E-postadress</label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </div>
      <div>
        <label htmlFor="admin-password">Lösenord</label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="admin-button" type="submit" disabled={pending}>
        {pending ? "Loggar in…" : "Logga in"}
      </button>
    </form>
  );
}
