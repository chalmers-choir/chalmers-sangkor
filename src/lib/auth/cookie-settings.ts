import { websiteAuth } from "./application-auth";

export function authCookies(
  env: Record<string, string | undefined> = process.env,
) {
  return websiteAuth(env).cookies;
}
