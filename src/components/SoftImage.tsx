"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

export function SoftImage({ alt, className, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      className={[className, "soft-image"].filter(Boolean).join(" ")}
      data-image-loaded={loaded}
      onLoad={() => setLoaded(true)}
    />
  );
}
