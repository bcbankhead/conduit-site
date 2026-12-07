**Summary:** Generate a standup summary from the task archive.

Generate a standup summary by reading the task archive.

## Steps

1. Run `date` to get the current date and day of week.
2. Determine the look-back window:
   - If today is **Monday**: look back to the previous **Friday** (and include Saturday/Sunday if present).
   - Otherwise: look back **1 day**.
3. Search `<real-data-root>/arc_system/data/tasks/<project>/` recursively — **never the current working
   directory**, and **not necessarily `CONDUIT_ROOT`** either (a packaged install's real data root is
   the OS userData convention, not `CONDUIT_ROOT` — see `arc-init.md`'s "Data paths" for
   the resolution rule; if `CONDUIT_ROOT` isn't already known from context, read it from the
   environment — `echo $CONDUIT_ROOT` in bash, `$env:CONDUIT_ROOT` in PowerShell — Conduit sets it
   dynamically on every terminal it launches, and it varies per install/machine). Only `<project>` itself is cwd-derived (resolved per
   `arc-init.md`'s "Project" rule). Search for:
   - **All task files**, whatever their status, that have an `## Activity Log` section with entries within the look-back window. Since ARC-0596 status lives in a `status:` frontmatter field rather than in the filename, so match on the id and read the field — never glob on a filename prefix.
   - **Every task file whose status is `active`** — these are in-flight work regardless of log dates. Since ARC-0456 `active` means genuinely being worked on and nothing else, so this is now a narrow, accurate set rather than the whole backlog; `todo` and blank-status files are deliberately not in it.
4. Read each matching file's Activity Log and Acceptance Checklist, and its frontmatter's
   `branch_key` and `external_issue`. **Every ticket reference names that ticket's display number**
   (ARC-1099.1): a key-shaped `branch_key`, else a key-shaped `external_issue`, else its native id —
   `displayTicketId` (`src/displayTicketId.js`), the number the Docket, the tabs and its commits show.
5. For any PR numbers mentioned in activity logs, check status via:
   ```
   gh pr view {number} --json state,mergedAt,title,baseRefName
   ```
   Map the result:
   - `merged` → note it as merged; infer environment from base branch (`main`/`master` → prod, `candidate` → staging, `develop` → testing)
   - `open` → "PR open, pending review"
   - `closed` + no `mergedAt` → flag as "PR closed without merging — investigate"
6. Present the standup in this format:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🟠  Standup — Monday, April 13 2026
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

**What got done:**
<One punchy line per ticket — lead with its display number (step 4), key action, and outcome.
 Include inferred deploy state when a PR was merged (e.g. "merged to main — in prod").
 Flag open questions inline. E.g.:
 "ABC-1234: feat/ branch open for review (PR #373), release/ branch ready to merge.
  Open: staging download URL — need team input.">

**Still in flight:**
<Active tasks only. One line each: display number + what's done + what's next + any blocker.>

**No-ticket work:**
<Ad-hoc tasks not tracked by a ticket — git workflow changes, tooling, config, etc.
 Omit this section entirely if there's nothing to report.>

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## Tone

- One punchy line per ticket. Lead with the ticket's display number (step 4) and the key fact.
- No preamble, no "Yesterday I worked on..." — just the facts.
- Flag blockers inline, not as a separate section.
- If nothing happened: "Quiet — nothing moved."
- Active tasks with no recent activity still surface under "Still in flight."

## Rules

- Only read from the task archive — do not guess or infer work from other sources.
- If a task file has no Activity Log section, note it based on checklist state only.
- Check PR status dynamically via `gh pr view` when PR numbers appear in activity logs.
- Do not modify any files. This is read-only.
