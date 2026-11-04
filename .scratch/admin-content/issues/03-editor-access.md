# Who can edit and how should Better Auth login work?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:grilling
Type: grilling
Mode: HITL
Status: open
Assignee: unassigned
Blocked by: none

## Question

Who should have access, who grants/revokes it, and which login method should Better Auth provide? Decide whether one owner and invited staff is sufficient or whether distinct editing/publishing permissions are needed. Include the first owner's setup, staff turnover and access recovery. Better Auth is fixed; the account policy and login method are open.

## Comments

4 November 2026 — User: "Just me initially, but in the future I would like ot integrate with csk-hub with OIDC". Design for one initial editor and future csk-hub OIDC login. Initial login method, owner provisioning and the transition to OIDC remain undecided. Future OIDC access must not silently imply every csk-hub member can administer the site.

4 November 2026 — User agreed to email/password for the initial account, with public registration disabled, then linking their csk-hub identity when OIDC is available. Owner setup and recovery details remain to be specified. This does not authorize provisioning credentials or enabling public sign-up during planning.
