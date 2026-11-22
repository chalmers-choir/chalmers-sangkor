import { Suspense } from "react";

import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { devSignInEnabled } from "@/lib/auth/dev";
import { hubOidcSettings } from "@/lib/auth/hub-oidc-settings";

import { LoginForm } from "./LoginForm";

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <AdminPanel
      title="Logga in"
      description="Logga in för att administrera webbplatsen."
      back={{ href: "/", label: "Chalmers Sångkör" }}
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <HubSignIn searchParams={searchParams} />
        </Suspense>
        <LoginForm devSignIn={devSignInEnabled()} />
      </div>
    </AdminPanel>
  );
}

async function HubSignIn({
  searchParams,
}: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { hub } = await searchParams;
  const enabled = Boolean(hubOidcSettings());
  if (!enabled && hub !== "failed" && hub !== "denied") return null;

  return (
    <div className="space-y-4">
      {hub === "failed" && (
        <Alert variant="destructive">
          <AlertDescription>
            Det gick inte att logga in med CSK Hub. Försök igen eller använd en
            engångskod.
          </AlertDescription>
        </Alert>
      )}
      {hub === "denied" && (
        <Alert variant="destructive">
          <AlertDescription>
            Ditt CSK Hub-konto saknar behörighet att administrera webbplatsen.
          </AlertDescription>
        </Alert>
      )}
      {enabled && (
        <form method="post" action="/api/admin/oidc/sign-in/">
          <Button type="submit">Logga in med CSK Hub</Button>
        </form>
      )}
    </div>
  );
}
