"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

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
      const { actor } = (await permission.json()) as {
        actor: { id: string; name: string };
      };
      posthog.identify(actor.id, { name: actor.name });
      posthog.capture("admin_signed_in");
      router.replace("/admin/");
      router.refresh();
    } catch {
      setError("Det gick inte att ansluta. Försök igen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        method="post"
        action="/api/admin/sign-in/"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const code = new FormData(event.currentTarget).get("code");
          void signIn({ path: "/api/admin/sign-in/", body: { code } });
        }}
      >
        <Field>
          <FieldLabel htmlFor="admin-code">Inloggningskod</FieldLabel>
          <Input
            id="admin-code"
            name="code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="XXXX-XXXX-XXXX"
            required
          />
          <FieldDescription>
            Be den som ansvarar för webbplatsens drift om en engångskod. Den
            gäller i 15 minuter.
          </FieldDescription>
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              <p>{error}</p>
            </AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Loggar in…" : "Logga in"}
        </Button>
      </form>

      {devSignIn && (
        <Card size="sm" aria-labelledby="admin-dev-sign-in">
          <CardHeader>
            <CardTitle id="admin-dev-sign-in">Utvecklingsinloggning</CardTitle>
            <p className="text-sm text-muted-foreground">
              Endast lokal utveckling.
            </p>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(["owner", "non-owner"] as const).map((role) => (
              <Button
                key={role}
                variant="outline"
                type="button"
                disabled={pending}
                onClick={() =>
                  void signIn({
                    path: "/api/admin/dev-sign-in/",
                    body: { role },
                  })
                }
              >
                {role === "owner"
                  ? "Logga in som ägare"
                  : "Logga in utan behörighet"}
              </Button>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
