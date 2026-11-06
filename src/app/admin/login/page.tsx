import { LoginForm } from "./LoginForm";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <section className="admin-panel admin-login">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Logga in</h1>
      <p>Logga in med CSK Hub för att administrera webbplatsen.</p>
      <LoginForm returnTo={params.returnTo ?? "/admin/"} error={params.error} />
      <p className="admin-help">
        Om ditt konto saknar webbplatsbehörighet kontaktar du CSK Hubs
        administratör.
      </p>
    </section>
  );
}
