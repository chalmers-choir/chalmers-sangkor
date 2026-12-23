/**
 * The site's public origin from `APP_ORIGIN`. Its former name `SITE_URL` counts only while the
 * current one is empty. Remove that once every deployed stack uses the current name.
 */
export function readAppOrigin(
  env: Record<string, string | undefined> = process.env,
) {
  return env.APP_ORIGIN || env.SITE_URL;
}
