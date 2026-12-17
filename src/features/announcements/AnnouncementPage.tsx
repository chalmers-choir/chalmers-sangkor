import Link from "next/link";

import { PageTransition } from "@/components/PageTransition";
import { RichText } from "@/components/RichText";
import { imageAddress, imageVersion } from "@/features/media/contract";
import { PublishedImage } from "@/features/media/PublishedImage";

import { publishedDate, type AnnouncementContent } from "./contract";

export function AnnouncementPage({
  content,
  publishedAt,
  preview = false,
}: {
  content: AnnouncementContent;
  publishedAt?: string;
  preview?: boolean;
}) {
  const coverId = imageVersion(content.image);
  const cover =
    preview && coverId ? imageAddress(coverId, true) : content.image;

  return (
    <PageTransition pageKey={content.slug}>
      <article className="archive-page announcement-page">
        <header className="container archive-heading">
          <Link className="archive-back" href="/">
            Startsidan
          </Link>
          <h1>{content.title}</h1>
          {publishedAt && (
            <p className="announcement-date">
              <time dateTime={publishedAt}>{publishedDate(publishedAt)}</time>
            </p>
          )}
          <span className="archive-heading-rule" aria-hidden="true" />
        </header>

        {content.image && (
          <figure className="container announcement-cover">
            <div className="announcement-cover-frame">
              <PublishedImage
                src={cover}
                alt={content.imageAlt}
                fill
                loading="eager"
                sizes="(max-width: 800px) calc(100vw - 40px), 1280px"
              />
            </div>
            {content.imageCredit && (
              <figcaption>Foto: {content.imageCredit}</figcaption>
            )}
          </figure>
        )}

        <div className="container announcement-reading">
          <RichText document={content.body} preview={preview} />
        </div>
      </article>
    </PageTransition>
  );
}
