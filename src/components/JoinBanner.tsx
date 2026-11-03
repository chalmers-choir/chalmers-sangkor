import Image from "next/image";
import { ActionLink } from "@/components/ActionLink";

export function JoinBanner() {
  return (
    <section className="join-banner">
      <div className="join-banner-image">
        <Image
          src="/images/choir-community.webp"
          alt="Sångare repeterar tillsammans med sina noter."
          fill
          sizes="(max-width: 700px) 100vw, 50vw"
        />
      </div>
      <div className="join-banner-copy">
        <span className="context-label">Det finns plats för fler röster</span>
        <h2>
          Hitta din
          <br />
          gemenskap.
        </h2>
        <p>
          Student eller inte. Van körsångare eller nyfiken på nästa steg. Hos
          oss möts vi i musiken.
        </p>
        <ActionLink href="/sok-till-koren/" className="button-light">
          Sjung med oss
        </ActionLink>
      </div>
    </section>
  );
}
