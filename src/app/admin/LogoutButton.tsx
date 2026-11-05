"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
export function LogoutButton() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  if (pathname.replace(/\/$/, "") === "/admin/login") return null;
  return (
    <div className="admin-logout">
      <button
        className="admin-logout-button"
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
