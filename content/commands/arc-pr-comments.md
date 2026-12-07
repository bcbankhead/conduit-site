**Summary:** Triage unresolved PR review comments into a severity-ordered fix plan, then resolve/fix them.

Fetch all unresolved PR review threads, deduplicate across bots, triage by severity, and produce a fix plan for human approval. After sign-off, resolve ignored threads and spawn subagents to fix the real issues.

Companion to `arc-code-review`: that command *generates* new findings by reviewing the diff and posts/fixes them. This command *triages comments that already exist* on the PR — from bots or human reviewers — into a fix plan. Same severity scale and alert-callout convention as `arc-code-review`, so a thread this command resolves and a finding that command posts read the same way to anyone reading the PR.

## Invocation

- `arc-pr-comments` — auto-detect PR from current branch
- `arc-pr-comments 608` — specific PR number
- `arc-pr-comments --tab <owner>/<repo> <pr>` — the PR Comments tab's own primed form; Conduit composes it, never a person (see below)

## Origin and PR tab

Each PR's comment rounds live in one tab of their own, titled `PR Comments: #<pr>` — `PR Comments: #<pr> (<repo name>)` when the PR is cross-repo (ARC-1067) — and keyed to the PR (ARC-1056). Which part of this command runs depends on where it is invoked, and the session decides that by reading its own invocation and its own first message — nothing else:

- **Origin — no `--tab` marker, in a tab that is not that PR's PR Comments tab.** This invocation only hands off.
  1. Resolve the PR: the given number, or the current branch's when none is given — `gh pr view [<pr>] --json number,url` — and the repository it belongs to: `gh repo view --json nameWithOwner --jq .nameWithOwner` (or the `owner/repo` segment of the PR's `url`). The two together are the PR's key; no ticket is needed, and none is resolved here.
  2. Call `mcp__conduit__spawn_phase` with `phase: 'pr-comments'`, `repo: '<owner>/<repo>'` and `pr: <number>`, and no `project`/`id`.
  3. End the turn in one line. On success: `PR Comments: #<pr> requested — the rounds run in that tab.` On `pr-tab-open`: the PR's tab is already open and has been revealed — say so, naming the tab the refusal names, and that the next round is typed there. On any other refusal, print it verbatim — `✕ [<gate>] <reason>` — and stop.
  **Nothing runs inline on any of those paths.** No Phase 1, no triage, no close: the tab where the command was typed stays open with its transcript as it was, and the work belongs to the PR's own tab.
- **PR tab — invoked as `--tab <owner>/<repo> <pr>`.** This is the PR Comments tab itself. Phases 1–4 below run unchanged, against that PR: step 1a reads `gh pr view <pr> --repo <owner>/<repo> --json …` rather than auto-detecting from the branch, since the tab starts in the worktree holding the PR's head branch only when one exists in the caller's repo (ARC-1179), and otherwise in the directory it was asked for from, which need not have the PR's head checked out. Step 4f's close (entry 7) renders here, in this tab.
- **Later rounds — typed in the PR tab.** A second round of comments is handled by typing `/arc-pr-comments` (or `/apc`) again in the PR Comments tab. A bare invocation in a tab whose own first message was `/arc-pr-comments --tab <owner>/<repo> <pr>` is that PR's tab: it runs in place, as the `--tab` form, against the same PR — it never hands off to itself. A bare invocation naming a *different* PR number is an origin call for that PR and hands off as above.

Re-running the origin form for a PR whose tab is open never opens a second one: `spawn_phase` reveals the existing tab (`pr-tab-open`) and the round continues there.

## Severity Scale

Same three-level scale as `arc-code-review` — do not invent intermediate levels:

| Label | Meaning |
|---|---|
| 🔴 **Critical** | Correctness bug, security issue, or broken contract — blocks merge |
| 🟡 **Suggested** | Meaningful improvement that belongs in this work before merge |
| 🔵 **Info** | Awareness only — no action required, but worth knowing |

## Phase 1: Fetch Unresolved Threads

### 1a. Identify the PR

```bash
# Auto-detect from current branch, or use the provided PR number
gh pr view --json number,headRepositoryOwner,title,headRefName,baseRefName,state
```

Resolve the ticket the head branch carries with `mcp__conduit__get_feature_branch`, passing `branch: <headRefName>`
(no arguments when it is the branch this tab has checked out), and capture `<ticket-id>` from its
`Ticket: <project>/<id>` line — never parse it off the branch name, since a branch may be named by the Conduit id
or by the Jira key (ARC-1005). It goes in the plan header for traceability (Vector 3), and it is what the close's
`<ticketId>` resolves to at step 4f. A branch carrying no ticket id is fine — the tool refuses it (`carries no
ticket id`, `no ticket carries`) — and the close drops the step that would have named one.

`state` is captured for step 4f: whether the PR is `OPEN` decides which form of the close's `<LandingPolicy>` renders, since a merged or closed PR is not one a push can update.

**Phases 1 through 3 flip no ticket status, and neither does 4e** — triaging comments and committing a fix are not a ticket transition, and `CLAUDE.md`'s task-status rule governs whichever session is doing the actual ticket work. The one exception is step 4f's close, whose two live landing options each mark `devdone` **on selection** — a status write the user takes deliberately by picking a landing, never one this workflow performs on its own initiative.

### 1b. Fetch ALL review threads via GraphQL

Use GraphQL to get thread resolution status — this is the only reliable source of truth. REST does not expose `isResolved`.

```bash
gh api graphql -f query='
{
  repository(owner: "{OWNER}", name: "{REPO_NAME}") {
    pullRequest(number: {PR_NUMBER}) {
      reviewThreads(first: 100) {
        nodes {
          id
          isResolved
          isOutdated
          path
          line
          comments(first: 20) {
            nodes {
              databaseId
              author { login }
              body
              path
              line
              originalLine
              createdAt
              url
            }
          }
        }
      }
    }
  }
}'
```

Paginate if `hasNextPage` is true. Collect every thread.

### 1c. Filter to unresolved threads only

- Keep threads where `isResolved == false`
- Note `isOutdated` — the diff may have moved; flag these for extra scrutiny

### 1d. Also fetch issue-level comments (PR conversation tab)

```bash
gh api --paginate "repos/{OWNER}/{REPO_NAME}/issues/{PR_NUMBER}/comments?per_page=100"
```

Filter to comments from **human reviewers only** (not bots). These are often the most important.

## Phase 2: Deduplicate & Classify

Multiple bots often flag the **same underlying issue** on the same file/line. Group them.

### 2a. Group by file + line range

Threads targeting the same file within a 5-line range likely address the same issue. Merge them into a single logical issue.

### 2b. Parse and map severity

Each bot uses different severity markers:

| Bot | Format | Example |
|-----|--------|---------|
| `coderabbitai[bot]` | Emoji badge in body | `🟠 Major`, `🟡 Minor`, `🔴 Critical` |
| `gemini-code-assist[bot]` | SVG image alt text | `![medium]`, `![high]`, `![low]` |
| `chatgpt-codex-connector[bot]` | Shield badge | `P1`, `P2`, `P3` |
| `devin-ai-integration[bot]` | HTML comment metadata | Parse `devin-review-comment` JSON for severity |

Collapse whatever the bot reports directly into `arc-pr-comments`'s three-level scale — do not carry a five-level scale through the rest of the workflow:

| Bot's raw severity | ARC severity |
|---|---|
| Critical / 🔴 Critical / P1 / high | 🔴 Critical |
| Major / 🟠 Major / Medium / P2 / medium | 🟡 Suggested |
| Minor / 🟡 Minor / Nitpick / P3 / low | 🔵 Info |

When multiple bots (or a bot and a human) flag the same deduplicated issue at different mapped severities, take the **highest** (🔴 > 🟡 > 🔵).

### 2c. Classify each issue

For each deduplicated issue, determine:

1. **Category** — same enum `arc-code-review` uses, so findings from both commands stay comparable: `Correctness` | `Security` | `Performance` | `Test Coverage` | `Maintainability` | `Style/Convention`
2. **Severity**: 🔴 Critical / 🟡 Suggested / 🔵 Info (from 2b)
3. **Confidence**: how likely is this a real problem vs. a false positive?
   - Human reviewer comments → always high confidence
   - Multiple bots flagging the same thing → high confidence
   - Single bot, no context about codebase patterns → low confidence
   - Bot flagging a SKILL.md or config file → usually noise

### 2d. Identify ignore candidates

Flag as **ignore candidate** if ANY of these apply:

- Bot comment on a non-source file (`.md`, config, migrations) with no security implications
- Style/nitpick-level feedback that contradicts project conventions (check `CLAUDE.md`, or `AGENTS.md` if that's what the repo uses instead)
- Bot flagging something that was intentionally designed that way (check git blame / PR description)
- Outdated thread (`isOutdated == true`) where the code has already changed
- Duplicate of another issue already being addressed
- Bot suggesting a pattern that contradicts a loaded skill or `CLAUDE.md` convention

## Phase 3: Write the Fix Plan

Write the plan under Conduit's own data root — the same `<real-data-root>` resolution every other ARC command uses (`arc-init.md`'s "Data paths": `CONDUIT_ROOT` itself for a dev checkout, the OS userData convention for `conduit` on a packaged install):

```
<real-data-root>/arc_system/data/pr-review-plans/<project>/pr-{PR_NUMBER}-review-plan.md
```

`<project>` resolves per `arc-init.md`'s "Project" rule, same as a ticket file's `<project>` segment. Create the directory if it does not exist.

**Do not write it inside the repo's working tree as tracked content.** For a dev checkout, `<real-data-root>` happens to be the repo root, but `arc_system/data/pr-review-plans/**/*.md` is gitignored the same way `tasks/`, `notions/`, and `procedures/` already are — the folder structure is tracked (with a `.gitkeep`), the plan files themselves are not. For a packaged install this is moot; the real data root lives entirely outside any repo.

**This directory is an archive — never delete from it.** One file per PR accumulates deliberately so recurring findings (the same correctness category, the same file types, the same missed test-coverage areas) can be spotted over time. When a pattern shows up across several accumulated plans (Retrospective target: 5–10), that's exactly what Vector 12 (Codify Repeatable Patterns as Procedures) is for — write it up as `arc_system/data/procedures/<name>.md`, don't just leave the pattern implicit in the archive. When a retrospective or pattern review is requested, read every file in the directory and summarize recurring themes.

### Plan Format

```markdown
# PR #{PR_NUMBER} Review Plan — "{PR_TITLE}"

**Branch:** {branch_name}
**Ticket:** {ticket_id, or "none detected"}
**PR URL:** {pr_url}
**Threads fetched:** {total} total, {unresolved} unresolved, {outdated} outdated
**Bot breakdown:** {count per bot}

---

## Issues to Fix (ordered by severity)

Only include issues that will actually be fixed. Items classified as ignored in Phase 2 go EXCLUSIVELY in the Ignored section below — never list them here.

### 1. [🔴/🟡/🔵 SEVERITY] {Short description of the issue}

- **File:** `path/to/file.ts#L{line}`
- **Category:** {category}
- **Flagged by:** @bot1, @bot2
- **Comment URL:** {url to first comment}
- **What's wrong:** {1-2 sentence explanation in plain english}
- **Suggested fix:** {concrete description of what to change}

> Original comment (from @bot1):
> {relevant excerpt — strip boilerplate/badges}

---

### 2. [{SEVERITY}] ...

---

## Ignored (with reasoning)

Each ignored item appears ONLY here — not duplicated in the Issues to Fix section above.

### I1. @{bot} on `path/to/file.ts#L{line}`

- **Why ignored:** {specific reason — e.g., "contradicts project convention in CLAUDE.md to not use explicit return types", "outdated thread, code already changed", "style nitpick on a config file"}
- **Original comment:** {link to comment}

### I2. ...

---

## Summary

- **{N} issues to fix** across {M} files (🔴 {n} / 🟡 {n} / 🔵 {n})
- **{K} comments ignored** ({reasons breakdown})
- Estimated complexity: {low/medium/high}
```

### Present to user

After writing the plan, tell the user:

> Review plan written to `<real-data-root>/arc_system/data/pr-review-plans/<project>/pr-{PR_NUMBER}-review-plan.md`.
> **{N} issues to fix** (🔴 {n} / 🟡 {n} / 🔵 {n}), **{K} ignored**. Please review and confirm to proceed.

**STOP HERE** (Vector 14 — Write a Plan Before Non-Trivial Implementation). Wait for the user to review and approve. Do not proceed until they confirm.

The gate is Vector 14's; the artifact is not. This is a PR-review plan, already written to its own file under `pr-review-plans/`, and it plans review triage rather than a ticket's implementation — so Vector 14's `## Plan` section does not apply here, and nothing from this phase is written into a ticket.

## Phase 4: Execute (after human approval)

Once the user approves (they may edit the plan first — re-read it before executing):

### 4a. Resolve ignored threads

For each ignored issue, resolve the GitHub thread with a brief comment explaining why:

```bash
# Post a reply comment on the thread
gh api -X POST "repos/{OWNER}/{REPO_NAME}/pulls/{PR_NUMBER}/comments" \
  -f body="Acknowledged — {reason}. Resolving." \
  -F in_reply_to={COMMENT_DATABASE_ID}

# Resolve the thread via GraphQL
gh api graphql -f query='
mutation {
  resolveReviewThread(input: { threadId: "{THREAD_NODE_ID}" }) {
    thread { isResolved }
  }
}'
```

Use concise, specific dismiss reasons. Examples:
- "Acknowledged — project convention is to omit explicit return types (see CLAUDE.md). Resolving."
- "Acknowledged — outdated thread, code has been refactored. Resolving."
- "Acknowledged — this is intentional; sessionStorage is only accessed client-side. Resolving."

### 4b. Fix real issues with subagents

Group related issues that touch the same file or logical unit. Launch **parallel subagents** (one per file or logical group, sequential instead if two groups touch the same file) using the Agent tool:

```
Fix the following review issue(s) in {FILE}:
[For each finding: Issue/Line/Category/What's wrong/Suggested fix]
Read the file first, understand the surrounding context, then make the targeted fix.
Do NOT touch unrelated code. Do NOT add comments unless the fix itself requires explanation.
After fixing, confirm the change is correct and report what you changed.
```

### 4c. Verify the fixes

Run the affected area's checks — typecheck, lint, and the relevant test suites. This is Vector 6's Protect phase: if a baseline was captured before Phase 1 started, classify any new deviation as intentional or a regression; if no baseline exists (common for a comment-triage pass that doesn't start with a full test run), say so rather than silently treating "tests still pass" as proof nothing broke. Report results honestly — Vector 13 applies: if something couldn't be run or verified, the corresponding plan item stays unresolved-in-spirit even after code changes, not silently marked done.

### 4d. Summarize and get acceptance — STOP

Present a brief, per-issue summary of what changed (one line each: issue → fix). **STOP and wait for the user to accept the fixes.** Do not commit, push, or resolve anything until they confirm.

### 4e. Commit the fixes and resolve threads (after acceptance)

Nothing is committed or pushed without an explicit ask first (Vector 2 — Work Complete — The Keyed Close, which names `arc_system/config/reference/close-catalogue.md` as the authority) — the commit prompt below IS that required ask, and this is the only authorized commit path in this workflow.

**Two prompts, in order, each about a different decision.** 4e's step 1 below asks how the fixes become a commit; this command asks it. The close then asks how the branch lands; entry 7 of the close catalogue asks that, and step 4f below is where it is raised. Neither answer stands for the other. This is deliberate: the amend path force-pushes, and a force-push folded into an option whose label is about landing would be authorized by a click that never mentioned it.

1. **Ask how to commit it**, as an interactive single-select via AskUserQuestion (Vector 17 — Ask Interactively; not a free-text "let me know" prompt), offering exactly these two options:
   - **Amend (no new message)** — fold the fixes into the branch-tip commit:
     ```bash
     git commit --amend --no-edit
     git push --force-with-lease        # never plain --force
     ```
   - **New commit (with message)** — this repo's convention is `<display number>: <description>` when a ticket is known (from Step 1a, or the plan header) — every ticket reference names that ticket's display number: its Jira key when keyed (the `Key:` line `mcp__conduit__get_feature_branch` answers for its `project`/`id`), else its native id (ARC-1099.1, `/asc` step 2c) — plain description otherwise — no emoji prefix, lowercase, states the *why* per Vector 7, plus the `Co-Authored-By` trailer:
     ```bash
     git commit -F <message-file>
     git push
     ```
2. **Resolve each fixed thread** — capture the pushed sha and reply, then resolve. Nothing has landed at this point and, if the close's `Do Nothing (Idle)` is taken, nothing will — so the reply claims a fix that is pushed, not a fix that is merged:
   ```bash
   SHA=$(git rev-parse --short HEAD)
   gh api -X POST "repos/{OWNER}/{REPO_NAME}/pulls/{PR_NUMBER}/comments" \
     -f body="Fixed in ${SHA} — {what changed}. Resolving." \
     -F in_reply_to={COMMENT_DATABASE_ID}
   gh api graphql -f query='
   mutation { resolveReviewThread(input: { threadId: "{THREAD_NODE_ID}" }) { thread { isResolved } } }'
   ```
   The reply names the sha, never a ticket id; where a reply does name a ticket, it names that ticket's display number.

   **This runs here, with the push, and never as a step of a landing option.** It needs the sha and nothing else, so it happens identically whichever landing option is later taken — including `Do Nothing (Idle)`. Offering it inside an option would make it something that option could decline, leaving a branch whose fixes are pushed and whose threads still say the bug is open.
3. **Re-query, then the Resolved banner** (ARC-1142). After the resolve mutations, re-run 1b's GraphQL
   query against the same PR, paginated as 1b is. **Only when zero threads have `isResolved == false`**,
   read the banner file `banners/resolved.txt` per `arc_system/config/reference/user-files.md`'s banner
   rule (a user override in `$CONDUIT_USER_DIR/banners/`, else the shipped default), with the Read tool and never a shell read (ARC-1174), and print its
   contents fenced and verbatim, as its own text-only message, directly before 4f's close. Its rows are
   never quoted here; the file is the banner. Any thread still unresolved, or a re-query that fails,
   prints no banner, and 4f's close follows as usual. No other exit prints it: not a declined commit,
   not a 4d stop, not a failed push.

   **Signal the resolution between the read and the banner** (ARC-1154). The order is fixed: the
   banner file is read first, then `mcp__conduit__flag_landed` is called once with `kind: 'resolved'`
   and no `tabId`, then the banner prints as its own text-only message, after that call's result. It lights the tab's
   gleam for a user looking elsewhere and plays the attention cue; `kind: 'resolved'` records no
   landing and never plays the landed sound, since nothing has landed. A failed call is reported in
   one line and does not stop the banner. It is made wherever the banner prints, and nowhere it does
   not; this command never calls `flag_landed` without `kind: 'resolved'`.

### 4f. Close — entry 7

Render the close catalogue's entry 7 (`/arc-pr-comments`): the `Fixes staged.` header literal, the `<fixSummary>`, and the Update PR / Auto landing picker. `<prNumber>`, the open PR's number, is this command's to supply from step 1a's `gh pr view`. Read
`arc_system/config/reference/close-catalogue.md` for the entry's exact form rather than composing it from this paragraph — the entry is the authority, this is the pointer to it.

Two things about `<fixSummary>` are this command's to supply: the per-thread fix lines, in the fix plan's severity order, and **the commit** — its short sha and whether 4e's step 1 amended the branch tip or added a new commit. The commit clause has no other surface; the prompt that decided it has already been dismissed by the time the close prints. The verification results from 4c go in the body, above the close, per `output-grammar.md`.

`<LandingPolicy>` normally renders its open-PR form here. Step 1a's `gh pr view` captured the PR's `state`, so whether it is `OPEN` is already known, and 4e's step 1 has already pushed to it. That form applies under a `pr` policy only: an open PR does not satisfy a `merge` policy, which still has to merge the branch locally. The catalogue's token definition holds all three cases and is the authority on which one renders.

## Known Bot Noise Patterns

These are **almost always ignorable** — but verify before dismissing:

1. **coderabbit on SKILL.md / CLAUDE.md files** — flags markdown structure, irrelevant
2. **gemini suggesting explicit return types** — check `CLAUDE.md`/lint config before accepting
3. **devin HTML comment metadata** — often duplicates what coderabbit already found
4. **codex P3 style suggestions** — usually preferences, not bugs
5. **Any bot suggesting `as` casts or non-null assertions** — check project conventions before accepting
6. **vercel[bot] deployment comments** — pure noise, never actionable
7. **Bot comments on migration files** — almost always false positives (auto-generated code)
