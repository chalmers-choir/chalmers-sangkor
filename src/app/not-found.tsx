import { PageTransition } from "@/components/PageTransition";
import { ActionLink } from "@/components/ActionLink";

export default function NotFound() {
  return (
    <main id="main">
      <PageTransition pageKey="not-found">
        <section className="container section not-found">
          <span className="context-label">404 · Sidan saknas</span>
          <h1>Här tappade vi tonen.</h1>
          <p>
            Sidan finns inte på den här adressen. Hitta tillbaka till musiken på
            startsidan.
          </p>
          <ActionLink href="/">Till startsidan</ActionLink>
        </section>
      </PageTransition>
    </main>
  );
}
