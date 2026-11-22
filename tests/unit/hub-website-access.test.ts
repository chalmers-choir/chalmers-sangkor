import { expect, test } from "bun:test";
import {
  hubGrantsWebsiteAdmin,
  websiteRolesClaim,
} from "../../src/lib/auth/hub-website-access";

const oldClaim = "https://chalmerssangkor.se/claims/website-admin";

test("Hub grants Admin when website-roles contains admin", () => {
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: ["admin"] })).toBe(true);
  expect(
    hubGrantsWebsiteAdmin({ [websiteRolesClaim]: ["admin", "moderator"] }),
  ).toBe(true);
  expect(
    hubGrantsWebsiteAdmin({ [websiteRolesClaim]: ["moderator", "admin"] }),
  ).toBe(true);
});

test("Hub denies Admin when website-roles does not grant admin", () => {
  expect(hubGrantsWebsiteAdmin({})).toBe(false);
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: [] })).toBe(false);
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: ["moderator"] })).toBe(
    false,
  );
});

test("Hub denies Admin when website-roles has the wrong shape", () => {
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: "admin" })).toBe(false);
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: true })).toBe(false);
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: null })).toBe(false);
  expect(hubGrantsWebsiteAdmin({ [websiteRolesClaim]: { admin: true } })).toBe(
    false,
  );
  expect(
    hubGrantsWebsiteAdmin({ [websiteRolesClaim]: ["admin", { role: "x" }] }),
  ).toBe(false);
});

test("the old boolean website-admin claim no longer grants Admin", () => {
  expect(hubGrantsWebsiteAdmin({ [oldClaim]: true })).toBe(false);
});
