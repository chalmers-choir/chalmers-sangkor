import { z } from "zod";

import { PublicationError, type PublicationContract } from "./store";

/**
 * Builds a publication contract from a Zod schema. A failed parse reports the
 * message set on the failing field, or `message` when the field sets none.
 */
export function schemaContract<Schema extends z.ZodType>(
  schema: Schema,
  message: string,
  hooks: Omit<PublicationContract<z.output<Schema>>, "parse"> = {},
): PublicationContract<z.output<Schema>> {
  return {
    ...hooks,
    parse(value) {
      const result = schema.safeParse(value, { error: () => message });
      if (!result.success) {
        throw new PublicationError(result.error.issues[0].message, 422);
      }

      return result.data;
    },
  };
}

/** Trimmed text of at most `max` characters. Empty is allowed. */
export function text(max: number) {
  return z.string().max(max).trim();
}

/** Trimmed, non-empty text of at most `max` characters. */
export function requiredText(max: number, message?: string) {
  return z.string().max(max, message).trim().min(1, message);
}

/** A full https:// address without credentials, or an empty string. */
export function httpsUrl(message: string) {
  return text(2048).refine((value) => !value || isHttpsUrl(value), message);
}

export function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

const site = "https://chalmerssangkor.se";

/**
 * A link to a public path on this site or a full https:// address.
 * Rejects admin and API paths, also when hidden behind URL encoding.
 */
export function isPublicHref(href: string) {
  if (href.includes("\\") || /[\u0000- ]/.test(href)) return false;

  const isPath = /^\/(?!\/)[a-zA-Z0-9/_?=&%#.-]*$/.test(href);
  if (!isPath && !isHttpsUrl(href)) return false;

  try {
    let pathname = new URL(href, site).pathname;
    for (let i = 0; i < 5; i++) {
      const decoded = decodeURIComponent(pathname);
      if (decoded === pathname) break;
      pathname = decoded;
    }

    if (
      pathname.startsWith("//") ||
      pathname.includes("%") ||
      /[\\\u0000- ]/.test(pathname)
    ) {
      return false;
    }

    const normalized = new URL(pathname, site).pathname;
    return !/^\/(?:admin|api)(?:\/|$)/i.test(normalized);
  } catch {
    return false;
  }
}

/** A point on an image in percent, used to crop it. */
export const focalPoint = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});
