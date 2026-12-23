import type { ImageProps } from "next/image";
import { Suspense } from "react";
import { SoftImage } from "@/components/SoftImage";
import { log } from "@/lib/log";
import { cacheLife, cacheTag } from "next/cache";
import sharp from "sharp";
import { imageVersion } from "@/features/media/contract";
import { library } from "@/features/media/server";
import staticPlaceholders from "@/features/media/static-placeholders.json";

async function publishedPlaceholder(id: string) {
  "use cache";
  cacheLife("days");
  cacheTag("publications");
  try {
    const result = await library().delivery(id, false);
    if (!result || result.statusCode !== 200 || !result.stream)
      return undefined;
    const input = Buffer.from(await new Response(result.stream).arrayBuffer());
    const image = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 10, height: 10, fit: "inside" })
      .webp({ quality: 35 })
      .toBuffer();
    return `data:image/webp;base64,${image.toString("base64")}`;
  } catch (error) {
    log.warn("media.placeholder_failed", { imageId: id, err: error });
    // A temporary storage failure must not take the whole page down.
    cacheLife({ stale: 0, revalidate: 30, expire: 60 });
    return undefined;
  }
}

export function PublishedImage(props: ImageProps) {
  return (
    <Suspense fallback={<PublishedImageFallback {...props} />}>
      <ResolvedPublishedImage {...props} />
    </Suspense>
  );
}

function PublishedImageFallback({ alt, ...props }: ImageProps) {
  const src = typeof props.src === "string" ? props.src : "";
  const preview = src.startsWith("/api/admin/media/");
  const blurDataURL = (staticPlaceholders as Record<string, string>)[src];
  return (
    <SoftImage
      key={src}
      {...props}
      alt={alt}
      unoptimized={preview}
      {...(blurDataURL ? { placeholder: "blur", blurDataURL } : {})}
    />
  );
}

async function ResolvedPublishedImage({ alt, ...props }: ImageProps) {
  const src = typeof props.src === "string" ? props.src : "";
  const preview = src.startsWith("/api/admin/media/");
  const id = imageVersion(src);
  const blurDataURL = id
    ? await publishedPlaceholder(id)
    : (staticPlaceholders as Record<string, string>)[src];
  return (
    <SoftImage
      key={src}
      {...props}
      alt={alt}
      unoptimized={preview}
      {...(blurDataURL ? { placeholder: "blur", blurDataURL } : {})}
    />
  );
}
