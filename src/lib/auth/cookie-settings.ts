import { websiteAuth } from "./application-auth";

export function authCookies(env?: Record<string, string | undefined>) {
  return websiteAuth(env).cookies;
}
