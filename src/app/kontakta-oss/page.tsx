import { PageTransition } from "@/components/PageTransition";
import type { Metadata } from "next";
import { Mail, Phone, ArrowUpRight } from "lucide-react";
import { PageIntro } from "@/components/PageIntro";
import { ActionLink } from "@/components/ActionLink";
import { contacts, site } from "@/content/site";

export const metadata: Metadata = {
  title: "Boka & kontakta oss",
  description:
    "Boka Chalmers Sångkör till ditt evenemang eller kontakta oss om konserter, biljetter och körlivet.",
  alternates: { canonical: "/kontakta-oss/" },
};
export default function ContactPage() {
  return (
    <PageTransition pageKey="kontakta-oss">
      <PageIntro
        label="Boka & kontakta"
        title="Vi hörs. Och gärna mer."
        description="En företagsfest, ett högtidligt ögonblick eller en kväll som behöver lite extra sång. Vi delar gärna musiken med er."
      />
      <section className="container section booking-intro">
        <div className="reading-copy">
          <span className="context-label">Boka ett framträdande</span>
          <h2>Musik för ditt tillfälle.</h2>
          <p>
            Stämningsfullt eller lättsamt, en hel kör eller en mindre ensemble.
            Vi hjälper dig att hitta ett framträdande som passar ert evenemang.
          </p>
          <p>
            Du kan boka damkör, manskör eller blandad kör. Priset beror på
            antalet sångare, längden på framträdandet och upplägget. Berätta om
            dina önskemål så tar vi det därifrån.
          </p>
          <ActionLink
            href={`mailto:${contacts[0].email}?subject=Bokningsf%C3%B6rfr%C3%A5gan`}
            external
          >
            Skicka en bokningsförfrågan
          </ActionLink>
        </div>
        <div className="booking-note">
          <span>Företagsfest. Högtid. Firande.</span>
          <p>
            Vissa stunder
            <br />
            förtjänar
            <br />
            fler röster.
          </p>
          <div className="choir-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
      </section>
      <section className="container section contact-section">
        <h2>Rätt person för din fråga.</h2>
        <div className="contact-grid">
          {contacts.map((contact) => (
            <article className="contact-person" key={contact.email}>
              <span className="context-label">{contact.role}</span>
              <h3>{contact.name}</h3>
              <p>{contact.title}</p>
              <a href={`mailto:${contact.email}`}>
                <Mail size={18} aria-hidden="true" />
                <span>{contact.email}</span>
              </a>
              <a href={`tel:${contact.tel}`}>
                <Phone size={18} aria-hidden="true" />
                {contact.phone}
              </a>
            </article>
          ))}
        </div>
      </section>
      <section className="container quiet-callout">
        <div>
          <h2>Något annat på hjärtat?</h2>
          <p>För allmänna frågor, skriv till oss.</p>
        </div>
        <a className="text-link" href={`mailto:${site.email}`}>
          {site.email}
          <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </section>
    </PageTransition>
  );
}
