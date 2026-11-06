export function LoginForm({
  returnTo,
  error,
}: {
  returnTo: string;
  error?: string;
}) {
  const message =
    error === "denied"
      ? "Ditt CSK Hub-konto saknar behörighet att administrera webbplatsen."
      : error === "unavailable"
        ? "CSK Hub är tillfälligt otillgängligt. Försök igen om en stund."
        : error === "login"
          ? "Inloggningen kunde inte slutföras. Starta ett nytt försök."
          : "";
  return (
    <>
      {message && <p role="alert">{message}</p>}
      <form method="get" action="/api/auth/sign-in/" className="admin-form">
        <input type="hidden" name="returnTo" value={returnTo} />
        <button className="admin-button" type="submit">
          Logga in med CSK Hub
        </button>
      </form>
    </>
  );
}
