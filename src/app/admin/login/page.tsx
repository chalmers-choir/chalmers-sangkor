import { Suspense } from "react";

import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { LoadingStatus } from "@/components/LoadingStatus";
import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { adminReturnPath } from "@/lib/auth/admin-return-path";
import { devSignInEnabled } from "@/lib/auth/dev";
import { hubOidcSettings } from "@/lib/auth/hub-oidc-settings";

import { HubSignInForm } from "./HubSignInForm";
import { LoginForm } from "./LoginForm";

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <AdminPanel
      title="Logga in"
      description="Logga in för att administrera webbplatsen."
      back={{ href: "/", label: "Chalmers Sångkör" }}
      badges={<EnvironmentBadge />}
    >
      <div className="space-y-6">
        <Suspense
          fallback={
            <>
              <LoadingStatus message="Laddar inloggning…" />
              {/* Without JavaScript the streamed options never replace this. */}
              <noscript>
                <LoginForm devSignIn={false} />
              </noscript>
            </>
          }
        >
          <SignInOptions searchParams={searchParams} />
        </Suspense>
      </div>
    </AdminPanel>
  );
}

async function SignInOptions({
  searchParams,
}: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { hub, returnTo } = await searchParams;
  const hubEnabled = Boolean(hubOidcSettings());
  const destination = adminReturnPath(returnTo);
  const automatic =
    hubEnabled && !devSignInEnabled() && typeof returnTo === "string" && !hub;

  if (automatic) {
    return <HubSignInForm returnTo={destination} automatic />;
  }

  return (
    <div className="space-y-6">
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
      {hubEnabled && <HubSignInForm returnTo={destination} automatic={false} />}
      <LoginForm devSignIn={devSignInEnabled()} />
    </div>
  );
}
