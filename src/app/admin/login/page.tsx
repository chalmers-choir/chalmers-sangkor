import { AdminPanel } from "@/components/admin/PublicationEditor";
import { devSignInEnabled } from "@/lib/auth/dev";

import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <AdminPanel
      title="Logga in"
      description="Logga in med en engångskod. Koden gäller i 15 minuter och kan bara användas en gång."
      back={{ href: "/", label: "Chalmers Sångkör" }}
    >
      <LoginForm devSignIn={devSignInEnabled()} />
    </AdminPanel>
  );
}
