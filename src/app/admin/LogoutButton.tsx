"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div>
      <button
        className="admin-button admin-secondary"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(false);
          try {
            const response = await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: "{}",
            });
            if (!response.ok) throw new Error("Logout failed");
            router.replace("/admin/login/");
            router.refresh();
          } catch {
            setPending(false);
            setError(true);
          }
        }}
      >
        {pending ? "Loggar ut…" : "Logga ut"}
      </button>
      {error && <p role="alert">Det gick inte att logga ut. Försök igen.</p>}
    </div>
  );
}
