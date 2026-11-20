import { createRequire } from "node:module";

const { get, put, del } = createRequire(import.meta.url)(
  "@vercel/blob",
) as typeof import("@vercel/blob");

// This is the entire storage boundary; tests replace the external SDK, never authorization.
export const privateStorage = {
  get(pathname: string, ifNoneMatch?: string) {
    return get(pathname, { access: "private", ifNoneMatch, useCache: true });
  },
  del(pathname: string) {
    return del(pathname);
  },
  put(pathname: string, bytes: Buffer, contentType: string) {
    return put(pathname, bytes, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: false,
    });
  },
};

export type ImageStorage = {
  del?(pathname: string): Promise<void>;
  get(
    pathname: string,
    ifNoneMatch?: string,
  ): Promise<{
    statusCode: number;
    stream: ReadableStream<Uint8Array> | null;
    blob: { contentType: string | null; size?: number | null; etag: string };
  } | null>;
};
