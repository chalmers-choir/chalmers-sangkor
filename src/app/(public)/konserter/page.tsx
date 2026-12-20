import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { readConcertCollections } from "@/features/concerts/server";
import { PageTransition } from "@/components/PageTransition";
import { PageIntro } from "@/components/PageIntro";
import { ConcertFeature } from "@/features/concerts/ConcertFeature";
import { ActionLink } from "@/components/ActionLink";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Konserter",
  description:
    "Upplev Chalmers Sångkör live. Här hittar du nästa konsert, tider och biljetter.",
  alternates: { canonical: "/konserter/" },
};

export default function ConcertsPage() {
  return (
    <PageTransition pageKey="konserter">
      <PageIntro
        label="Konserter"
        title="Vi ses framför scenen."
        description="Från vårens första toner till vinterns julsånger. Här hittar du nästa tillfälle att uppleva oss live."
      />
      <Suspense
        fallback={
          <p className="container" role="status">
            Laddar konserter…
          </p>
        }
      >
        <ConcertList />
      </Suspense>
    </PageTransition>
  );
}

async function ConcertList() {
  await connection();
  const { upcoming, archive } = await readConcertCollections();

  return (
    <>
      <section className="container section concert-list">
        <h2>Kommande konserter</h2>
        {upcoming.map((concert) => (
          <ConcertFeature key={concert.slug} concert={concert} />
        ))}
        {!upcoming.length && (
          <p>Inga kommande konserter är publicerade just nu.</p>
        )}
      </section>
      <section className="container section concert-list concert-archive">
        <h2>Tidigare konserter</h2>
        {archive.map((concert) => (
          <ConcertFeature key={concert.slug} concert={concert} />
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
    </>
  );
}
