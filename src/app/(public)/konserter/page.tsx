import { readPublishedConcerts } from "@/lib/concerts/server";
import { concertCollections } from "@/lib/concerts/contract";
import { PageTransition } from "@/components/PageTransition";
import type { Metadata } from "next";
import { PageIntro } from "@/components/PageIntro";
import { ConcertFeature } from "@/components/ConcertFeature";
import { ActionLink } from "@/components/ActionLink";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Konserter",
  description:
    "Upplev Chalmers Sångkör live. Här hittar du nästa konsert, tider och biljetter.",
  alternates: { canonical: "/konserter/" },
};
export default async function ConcertsPage() {
  const { upcoming, archive } = concertCollections(
    await readPublishedConcerts(),
  );
  return (
    <PageTransition pageKey="konserter">
      <PageIntro
        label="Konserter"
        title="Vi ses framför scenen."
        description="Från vårens första toner till vinterns julsånger. Här hittar du nästa tillfälle att uppleva oss live."
      />
      <section className="container section concert-list">
        <h2>Kommande konserter</h2>
        {upcoming.map((concert) => (
          <ConcertFeature key={concert.slug} content={concert} />
        ))}
        {!upcoming.length && (
          <p>Inga kommande konserter är publicerade just nu.</p>
        )}
      </section>
      <section className="container section concert-list">
        <h2>Tidigare konserter</h2>
        {archive.map((concert) => (
          <ConcertFeature key={concert.slug} content={concert} />
        ))}
        {!archive.length && <p>Inga tidigare konserter är publicerade ännu.</p>}
      </section>
      <section className="container quiet-callout">
        <div>
          <h2>Missa inte nästa konsert.</h2>
          <p>Följ oss för nya konsertdatum och glimtar från körlivet.</p>
        </div>
        <ActionLink href={site.instagram} external secondary>
          Följ oss på Instagram
        </ActionLink>
      </section>
    </PageTransition>
  );
}
