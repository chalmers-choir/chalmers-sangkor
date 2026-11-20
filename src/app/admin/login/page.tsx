import { devSignInEnabled } from "@/lib/auth/dev";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <section className="admin-panel admin-login">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Logga in</h1>
      <p>
        Logga in med en engångskod. Koden gäller i 15 minuter och kan bara
        användas en gång.
      </p>
      <LoginForm devSignIn={devSignInEnabled()} />
    </section>
  );
}
