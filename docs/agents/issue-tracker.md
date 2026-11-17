# Issue tracker

Use GitHub Issues in `liamcco/chalmers-sangkor` for specs and tickets. Run `gh` from this checkout to resolve the repository from its remote.

## Issue operations

- Create an issue with `gh issue create --title "…" --body-file <file>`.
- Fetch a ticket and its conversation with `gh issue view <number> --comments`. Fetch structured fields with `gh issue view <number> --json number,title,body,labels,comments`.
- List tickets with `gh issue list --state open --json number,title,body,labels,comments`. Add `--label` and adjust `--state` as needed.
- Comment with `gh issue comment <number> --body-file <file>`.
- Update labels with `gh issue edit <number> --add-label "…"` or `--remove-label "…"`. Resolve label names using `triage-labels.md`.
- Close a ticket with `gh issue close <number>`.

## Pull requests as a triage surface

**PRs as a request surface: no.**

When enabled, use the same triage roles for external pull requests. List open PRs with `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` and keep associations `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, and `NONE`. Use `gh pr view <number> --comments` and `gh pr diff <number>` to read them, and `gh pr comment`, `gh pr edit`, or `gh pr close` to update them. Resolve bare numbers with `gh pr view` first and fall back to `gh issue view`.

## Wayfinding operations

- Create a map as a single issue with the `wayfinder:map` label and sections for Notes, Decisions so far, and Fog.
- Link each ticket as a GitHub sub-issue through `gh api` and label it `wayfinder:<type>` using `research`, `prototype`, `grilling`, or `task`. If sub-issues are unavailable, add the ticket to a task list in the map and put `Part of #<map>` at the top of the ticket.
- Use GitHub issue dependencies for blockers. Get the blocker's numeric database ID with `gh api repos/<owner>/<repo>/issues/<number> --jq .id` and create the dependency with `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`. If dependencies are unavailable, record the blockers in a `Blocked by: #<number>, #<number>` line on the ticket.
- Pick the first open, unassigned ticket in map order whose blockers are all closed. Use `issue_dependencies_summary.blocked_by` to check for open native dependencies. Follow the references in `Blocked by` when using the fallback.
- Claim the ticket with `gh issue edit <number> --add-assignee @me` before starting work.
- Resolve the ticket by commenting with the answer, closing the issue, and appending the decision and ticket link to the map.
