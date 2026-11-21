import "server-only";

export function hubOidcSettings() {
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  const clientSecret = process.env.OIDC_CLIENT_SECRET;
  if (!issuer || !clientId || !clientSecret) return null;

  const url = URL.parse(issuer);
  if (url?.protocol !== "https:" || url.search || url.hash) return null;
  if (url.username || url.password) return null;

  return { issuer, url, clientId, clientSecret };
}
