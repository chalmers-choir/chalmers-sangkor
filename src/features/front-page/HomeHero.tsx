import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { HeroMotion } from "@/features/front-page/HeroMotion";
import type { FrontPageContent } from "@/features/front-page/contract";

export function HomeHero({
  content,
  image,
}: {
  content: FrontPageContent;
  image: ReactNode;
}) {
  return (
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy">
          <HeroMotion title={content.title} />
          <p>{content.description}</p>
          <div className="action-row">
            <ActionLink href={content.primary.href} className="button-light">
              {content.primary.label}
            </ActionLink>
            <Link href={content.secondary.href} className="hero-text-link">
              {content.secondary.label}
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image">{image}</div>
          {content.credit && (
            <p className="hero-image-caption">Foto: {content.credit}</p>
          )}
        </div>
      </div>
    </section>
  );
}
