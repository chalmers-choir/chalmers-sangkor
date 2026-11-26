export const websiteRolesClaim =
  "https://chalmerssangkor.se/claims/website-roles";

/**
 * Admin access needs the `admin` role in the website-roles claim. Anything
 * else fails closed: a missing claim, a non-array value, or a non-string entry.
 * Other role strings are ignored, so Hub can add roles later without breaking
 * sign-in.
 */
export function hubGrantsWebsiteAdmin(profile: Record<string, unknown>) {
  const roles = profile[websiteRolesClaim];
  if (!Array.isArray(roles)) return false;
  if (!roles.every((role) => typeof role === "string")) return false;
  return roles.includes("admin");
}
