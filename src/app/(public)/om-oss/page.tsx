import { Suspense } from "react";
import { readPublishedRecruitment } from "@/lib/recruitment/server";
import { PageTransition } from "@/components/PageTransition";
import type { Metadata } from "next";
import Image from "next/image";
import { PageIntro } from "@/components/PageIntro";
import { ChoirCards } from "@/components/ChoirCards";
import { JoinBanner } from "@/components/JoinBanner";

export const metadata: Metadata = {
  title: "Om kören",
  description:
    "Lär känna Chalmers Sångkör, våra tre delkörer och en sångartradition som började 1870.",
  alternates: { canonical: "/om-oss/" },
};
async function AboutPage() {
  const recruitment = await readPublishedRecruitment();
  return (
    <PageTransition pageKey="om-oss">
      <PageIntro
        label="Om kören"
        title="En kör att höra till."
        description="Musiken är vår mötesplats. Här har generationer av sångare hittat sin röst, sina vänner och en plats att komma tillbaka till."
      />
      <section className="container section about-intro">
        <div className="reading-copy">
          <span className="context-label">Sedan 1870</span>
          <h2>
            En lång historia.
            <br />
            Ett levande körliv.
          </h2>
          <p>
            Chalmers Sångkör är Chalmers äldsta förening och en av de största
            inom studentkåren. I dag är vi över hundra sångare i tre delkörer:
            Manskören, Damkören och Kammarkören.
          </p>
          <p>
            Vi sjunger på Chalmers högtider och mösspåtagningar, gör egna
            konserter och delar musiken med Göteborg. Men körlivet fortsätter
            också efter sista ackordet, på resor, sittningar och i vår körlokal
            Klok.
          </p>
          <p>
            Du behöver inte vara student för att vara en del av oss. Det som
            förenar oss är glädjen i att sjunga tillsammans.
          </p>
        </div>
        <div className="about-image">
          <Image
            src="/images/choir-outdoors.webp"
            alt="Sångare från Chalmers Sångkör under ett gemensamt utomhusframträdande."
            fill
            sizes="(max-width: 800px) 100vw, 50vw"
          />
        </div>
      </section>
      <section className="container section">
        <div className="section-heading">
          <h2>Hitta din klang.</h2>
          <p>Lär känna våra delkörer och deras historia.</p>
        </div>
        <ChoirCards />
      </section>
      <div className="container banner-container">
        {recruitment && <JoinBanner content={recruitment} />}
      </div>
    </PageTransition>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Laddar innehåll…</p>}>
      <AboutPage />
    </Suspense>
  );
}
