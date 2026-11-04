import { LoginForm } from "./LoginForm";
export default function LoginPage() {
  return (
    <section className="admin-panel admin-login">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Logga in</h1>
      <p>Logga in med ditt ägarkonto för att administrera webbplatsen.</p>
      <LoginForm />
      <p className="admin-help">
        Behöver du återställa lösenordet? Kontakta den som ansvarar för
        webbplatsens drift.
      </p>
    </section>
  );
}
