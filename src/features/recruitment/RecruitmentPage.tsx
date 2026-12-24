import { PageTransition } from "@/components/PageTransition";
import { PublishedImage } from "@/features/media/PublishedImage";
import { ArrowUpRight } from "lucide-react";
import { PageIntro } from "@/components/PageIntro";
import { ActionLink } from "@/components/ActionLink";
import { Faq } from "@/features/faqs/Faq";
import { site } from "@/content/site";
import { readPublishedChoirs } from "@/features/choirs/server";
import {
  selectedRecruitment,
  type RecruitmentContent,
} from "@/features/recruitment/contract";
import type { Faq as FaqEntry } from "@/features/faqs/contract";
import { Badge } from "@/components/ui/badge";

export async function RecruitmentPage({
  content: recruitment,
  faqEntries,
}: {
  content: RecruitmentContent | null;
  faqEntries?: FaqEntry[];
}) {
  const choirs = await readPublishedChoirs();
  return (
    <PageTransition pageKey="sok-till-koren">
      <PageIntro
        label="Sjung med oss"
        title="Din röst. Vår nästa klang."
        description="Tre delkörer, två terminer och en förening. Oavsett om du studerar, arbetar eller bara älskar körsång kan det här bli din plats."
      />
      <section className="container section recruitment-layout">
        <div className="recruitment-photo">
          <PublishedImage
            src="/images/choir-community.webp"
            alt="En repetition med körsångare och noter i en ljus lokal."
            fill
            sizes="(max-width: 800px) 100vw, 50vw"
            loading="eager"
          />
        </div>
        <div className="recruitment-copy">
          {recruitment && (
            <Badge variant="outline">{recruitment.semester}</Badge>
          )}
          <h2>Nästa kapitel kan bli ditt.</h2>
          {recruitment ? (
            <ApplicationStatus content={recruitment} />
          ) : (
            <>
              <p>
                Vi tar in nya sångare varje termin. Följ oss på Instagram för
                att få veta när ansökan öppnar.
              </p>
              <ActionLink href={site.instagram} external>
                Följ oss på Instagram
              </ActionLink>
            </>
          )}
          <a href={`mailto:${site.email}`} className="text-link">
            Frågor om att söka?
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
      <section className="rehearsal-section">
        <div className="container">
          <div className="section-heading">
            <h2>
              En kväll i veckan.
              <br />
              Mycket att se fram emot.
            </h2>
            <p>Välj kören som passar din stämma.</p>
          </div>
          <div className="rehearsal-grid">
            {choirs.map((choir) => (
              <div
                key={choir.id}
                className={`rehearsal-item choir-${choir.id}`}
              >
                <span>{choir.day}</span>
                <h3>{choir.name}</h3>
                <p>{choir.voices}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="container section faq-section">
        <div>
          <span className="context-label">Bra att veta</span>
          <h2>Nyfiken på körlivet?</h2>
          <p>
            Här är svar på några vanliga frågor. Du är alltid välkommen att höra
            av dig.
          </p>
        </div>
        <Faq entries={faqEntries} />
      </section>
    </PageTransition>
  );
}

function ApplicationStatus({ content }: { content: RecruitmentContent }) {
  const open = content.status === "open";
  const { text, url } = selectedRecruitment(content);

  return (
    <>
      <p className="recruitment-status">
        <span aria-hidden="true" />
        {open ? "Ansökan är öppen" : "Ansökan är stängd"}
      </p>
      <p>{text}</p>
      {url && (
        <ActionLink
          href={url}
          external
          analyticsEvent="recruitment_link_clicked"
          analyticsKind={content.status}
        >
          {open ? "Ansök till kören" : "Anmäl intresse"}
        </ActionLink>
      )}
    </>
  );
}
