"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  if (pathname.replace(/\/$/, "") === "/admin/login") return null;

  async function logOut() {
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/admin/sign-out/", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");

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
        className="border-[#d8dbd1] bg-white text-[#293e31] hover:bg-[#e9e8de]"
        disabled={pending}
        onClick={logOut}
      >
        {pending ? "Loggar ut…" : "Logga ut"}
      </Button>
    </div>
  );
}
