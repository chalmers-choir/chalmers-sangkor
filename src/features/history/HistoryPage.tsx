import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/PageTransition";
import { historyRoutes } from "@/features/history/pages";

const imageDimensions: Record<string, { width: number; height: number }> = {
  "/images/history/chalmers-fuling.webp": { width: 717, height: 794 },
  "/images/history/damkor-lusselelle.webp": { width: 666, height: 1000 },
  "/images/history/damkor-emely.webp": { width: 1024, height: 683 },
};

export function HistoryPage({
  page,
}: {
  page: NonNullable<
    ReturnType<typeof import("@/features/history/pages").historyPageForSlug>
  >;
}) {
  const heroDimensions =
    page.key === "dk"
      ? { width: 1000, height: 722 }
      : { width: 1500, height: 1000 };

  return (
    <PageTransition pageKey={page.slug}>
      <article
        className={`archive-page archive-${page.key}`}
        style={{ "--archive-accent": page.accent } as CSSProperties}
      >
        <header className="container archive-heading">
          <Link className="archive-back" href="/om-oss/">
            Om kören
          </Link>
          <h1>{page.title}</h1>
          <span className="archive-heading-rule" aria-hidden="true" />
        </header>

        {page.hero && (
          <figure className="archive-cover container">
            <Image
              src={page.hero}
              alt={`${page.label} samlad för ett framträdande.`}
              width={heroDimensions.width}
              height={heroDimensions.height}
              priority
              sizes="(max-width: 800px) calc(100vw - 40px), 1280px"
            />
          </figure>
        )}

        <div className="container archive-reading">
          <div className="archive-prose">
            {page.blocks.map((block, index) => {
              if (block.type === "rule")
                return <hr className="archive-rule" key={`block-${index}`} />;
              if (block.type === "image") {
                const dimensions = imageDimensions[block.src] ?? {
                  width: 1200,
                  height: 800,
                };
                return (
                  <figure className="archive-image" key={`block-${index}`}>
                    <Image
                      src={block.src}
                      alt={block.alt}
                      width={dimensions.width}
                      height={dimensions.height}
                      sizes="(max-width: 800px) calc(100vw - 40px), 820px"
                    />
                    {block.caption && <figcaption>{block.caption}</figcaption>}
                  </figure>
                );
              }
              if (block.type === "quote")
                return (
                  <blockquote key={`block-${index}`}>
                    <p>{block.text}</p>
                  </blockquote>
                );
              if (block.type === "heading") {
                return block.text === "Mer om våra delkörer" ? (
                  <section className="archive-choirs" key={`block-${index}`}>
                    <h2>{block.text}</h2>
                    <ul>
                      {historyRoutes
                        .filter((route) => route.aboutSlug)
                        .map((route) => (
                          <li key={route.key}>
                            <Link href={`/om-oss/${route.aboutSlug}/`}>
                              {route.label}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </section>
                ) : (
                  <h2 key={`block-${index}`}>{block.text}</h2>
                );
              }
              return <p key={`block-${index}`}>{block.text}</p>;
            })}
          </div>

          <nav className="archive-related" aria-label="Fler sidor om kören">
            <Link href="/om-oss/">Om Chalmers Sångkör</Link>
            {page.aboutSlug && (
              <Link href={`/om-oss/${page.aboutSlug}/`}>Om {page.label}</Link>
            )}
            {historyRoutes
              .filter((route) => route.key !== page.key)
              .map((route) => (
                <Link href={`/om-oss/${route.slug}/`} key={route.key}>
                  {route.label}s historia
                </Link>
              ))}
          </nav>
        </div>
      </article>
    </PageTransition>
  );
}
