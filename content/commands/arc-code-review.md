**Summary:** Review code with parallel specialized reviewers.

Review code using parallel specialized reviewers, with the same 🔴/🟡/🔵 severity scale in every mode. Replaces the former separate `review-pr`/`self-review` commands (ARC-0151/ARC-0149 still refer to this as `/review-pr` — same behavior, new name).

## Usage

`arc-code-review [PR number or URL]`

- **No argument — resolve the branch's PR first.** Look for an open PR whose head is the current branch. Found: review that PR's diff, on the own-PR path — the head branch is yours by construction. Not found, or `gh` is absent, unauthenticated, or the repo has no remote: review the current branch's diff vs its base (committed + uncommitted), the same as a PR diff would show — **local mode**, the behaviour every bare run had before ARC-0676.6. Either way it is self-fix and stops at staging: fix → verify → stage → hand off, never commit or push. Local mode never touches GitHub. The hand-off itself is the close, and the close is `arc_system/config/reference/close-catalogue.md`'s, not this file's — see Step 6.
- **A trailing `--run` is the run marker, not an argument** (ARC-0938). Conduit composes it alone,
  for the parent Review a Conductor run's `Run complete.` close spawns (`codeReviewPrompt`,
  `electron/commands.js`). Strip it before every rule here, so `/arc-code-review --run` is a bare run
  and never PR mode. It is honoured only in *Parent mode* below; in any other mode, print one line —
  `🟡 --run ignored: this branch is not a Conductor parent's feature branch` — and run hand-driven, so a
  mis-marked tab fails toward asking.
- **PR number/URL argument — PR mode.** Fetches that PR's diff via `gh`. If the PR's head branch matches your current branch (it's your own PR), offers the same local self-fix path, ending in the same place — staged, never committed, never pushed. Step 6 withdrew the commit-and-push confirmation that used to sit here; the close's `Execute ARC Source Control?` option is the only route from a finding to a landed change. Otherwise, posts findings as individually resolvable inline comments on the PR — no overview/summary comment, no local edits to someone else's code. **Another author's PR is handed off to a PR Review tab first** (ARC-1056) — see *Origin and PR Review tab* below; the inline review described here runs in that tab.
- **`--tab <owner>/<repo> <pr>` — the PR Review tab's own primed form** (ARC-1056). Conduit composes it (`prTabPrompt`, `electron/commands.js`), never a person. See *Origin and PR Review tab* below.

## Origin and PR Review tab (ARC-1056)

A review of **another author's PR** runs in a tab of its own, titled `PR Review: #<pr>` — `PR Review: #<pr> (<repo name>)` when the PR is cross-repo (ARC-1067) — and keyed to the PR, so a PR that needs several review rounds keeps one session. Your own PR, and every bare run, are unchanged. Which part runs is decided before Step 1, from this invocation and this session's own first message — nothing else:

- **PR number/URL given, no `--tab` marker — the origin.** Resolve `<owner>/<repo>` and the PR number as Step 1's *Argument given* branch does, then decide whose PR it is. Run both:

  ```bash
  gh pr view <PR> --repo <owner>/<repo> --json author --jq .author.login
  gh api user --jq .login
  ```

  Compare the two logins **case-insensitively, trimmed** — `claimRules.js`'s `normalizeLogin` rule; GitHub logins are case-insensitive, so `BCBankhead` and `bcbankhead` are the same author.
  - **Same login — your own PR.** Nothing here applies: continue at Step 1 exactly as before, inline.
  - **Either command fails, or answers nothing** — `gh` absent, unauthenticated, offline, the PR not found. Print exactly one line, `🟡 PR author not checked: <reason> — reviewing inline`, naming what failed, and continue at Step 1 inline exactly as before. Never guess an author, and never hand off on an unknown one.
  - **A different login — another author's PR.** This invocation only hands off. Call `mcp__conduit__spawn_phase` with `phase: 'pr-review'`, `repo: '<owner>/<repo>'` and `pr: <number>`, and no `project`/`id`, then end the turn in one line. On success: `PR Review: #<pr> requested — the review runs in that tab.` On `pr-tab-open`: the PR's Review tab is already open and has been revealed — say so, naming the tab the refusal names, and that the next round is typed there. On any other refusal, print it verbatim — `✕ [<gate>] <reason>` — and stop. **Nothing runs inline on any of those paths**: no review, no Step 7 archive, no close. The tab where the command was typed stays open with its transcript intact.
- **`--tab <owner>/<repo> <pr>` — the PR Review tab itself.** Strip the marker and its two values, then run Step 1's *Argument given* branch with `<PR>` = `<pr>` and `<owner>/<repo>` as given, and every later step unchanged: this is PR mode on someone else's PR, so Step 2's `--no-tools` rule, Step 6's inline-comment payload, Step 7's `peer` archive and the pickerless close all apply here, in this tab. The author check above is not re-run — the origin already made it.
- **Later rounds — typed in the PR Review tab.** A bare `/arc-code-review` (or `/acr`), or one naming the same PR, in a tab whose own first message was `/arc-code-review --tab <owner>/<repo> <pr>` is that PR's tab: it runs in place, as the `--tab` form, against the same PR — it never hands off to itself, and a bare run there is **not** local mode, since the tab is keyed to the PR, and its working tree is the PR's head only when a worktree in the caller's repo held that branch at spawn (ARC-1179). Naming a *different* PR is an origin call for that PR.

Re-running the origin form for a PR whose Review tab is open never opens a second one: `spawn_phase` reveals the existing tab (`pr-tab-open`) and the round continues there.

## Conductor modes — unit and parent (ARC-0900.10)

**Decide this before Step 1.** Call `mcp__conduit__get_feature_branch` with no arguments: it reads this tab's
checked-out branch and answers the ticket it carries (`Ticket: <project>/<id>`), whether the branch is named by
the Conduit id or by the Jira key (ARC-1005). Read that ticket. A refusal (`carries no ticket id`, `no ticket
carries`) means no ticket: local mode. Two shapes change this run; every other branch runs the modes above unchanged.

- **Unit mode** — the ticket has a `parent:`, and `mcp__conduit__get_tree_status` on that parent shows
  this leaf's `runOf` non-null. Read `arc_system/directives/conductor-unit.md` in full first. A leaf
  whose `runOf` is null was started out of turn: normal local mode, whose base is still its
  container's feature branch when the container owns one (*Local mode*, below).
- **Parent mode** — `get_tree_status` on the ticket itself answers with leaves (it is refused
  `no-subtasks` on a leaf), and the branch is that parent's feature branch.

**Fail closed.** If the ticket has a `parent:`, or this tab was spawned as a Conductor unit, and
`get_tree_status` fails or Conduit is unreachable, stop with one line —
`Cannot tell unit from local mode: get_tree_status failed (<reason>).` — and review nothing. Never fall
back to local mode: it asks, and a unit tab is unwatched.

### Unit mode — unattended, fixes its own findings

A unit tab never asks (ARC-0900 decision 7), so every question this file raises in local mode is
answered here by rule instead, and the run ends on `close-catalogue.md` entry 12's Review form, never
the dispatch rule.

1. **Base is the feature branch**, not `<defaultBranch>`: the `Feature branch: ref <name>` line of
   `mcp__conduit__get_feature_branch` (no arguments). Any other answer stops the review with that line.
   `BASE=$(git merge-base <feature branch> HEAD)`; the diff is this unit's own work, not its siblings'. No PR lookup: a unit
   branch is never pushed. An empty diff archives and closes on entry 12's Review form as below.
2. **Steps 2 to 5 run unchanged** — the same pipeline, tool stages and agent stages alike, with the same
   severities and terminal report.
3. **Fix without asking** (decision 9). Every 🔴/🟡 finding within this unit's scope is fixed, as
   Step 6's `Fix them` does. A finding that is not this unit's to fix — it lies in a sibling's work, or
   fixing it would change the parent's Shared Contract — is left, and so is one whose fix fails.
4. **Commit, then test.** A red suite is never judged as-is: its failures are classified per
   `conductor-unit.md`, *Pre-existing test failures*, and only an **introduced** failure counts below —
   pre-existing and flaky ones are caveated there and pass. Nothing fixed: no commit and no revert —
   run the repo's own test command, and an introduced failure blocks the unit as below. Otherwise
   `git add` the fixed files and make one commit on this unit branch, subject
   `Fix review findings (<UNIT-ID>)`, ending with the session's attribution trailer; never `--amend`,
   never `--no-verify`, never a push. Then the repo's own test command, in full, classified first. **No
   introduced failure → no revert**: the fix stands. On an introduced failure, revert only the commit
   this step made — `git log -1 --format=%s` must read exactly `Fix review findings (<UNIT-ID>)`, else
   revert nothing and block — with `git revert --no-edit HEAD`, and re-run and re-classify the tests.
   No introduced failure now, the fix caused it: its findings are left unfixed and recorded in item 6.
   Still introduced, the failure stands without the fix and blocks the unit — flip it `blocked`, the
   introduced failures in its `statusNote` prefixed `Review:` (`conductor-unit.md`, *Blocks and the
   status re-read*), and close on entry 12's blocked form.
5. **Warn on the Touch Set** (decision 4). `git diff --name-only <feature branch>...HEAD` against the
   paths under the ticket's `## Touch Set`. Each path outside it is reported in one line —
   `🟡 Outside the Touch Set: <path>` — and recorded in a `log-entry`. **It never blocks.** A ticket
   with no `## Touch Set` says so in one line.
6. **Record every finding left unfixed** — one `update_ticket` `log-entry` each:
   `Unfixed review finding: <🔴|🟡> <title> (<file>:<line>) — <why it was left>`. The parent's Review
   reads these lines (decision 10).
7. **Step 7 archives**, under `self`, mode `unit`, and calls `finish_phase` with `phase: 'review'`.
   Then close on entry 12's Review form, `Unit reviewed.`, which spawns the unit's Land.

The commit in item 4 is the one exception to this file's "never commit" rule, and it is the run's act,
under the run's standing consent (`close-catalogue.md`, *Vector 2's two guarantees*, entry 12).

### Parent mode — the problems between units

Attended, like every parent phase (decision 7): Step 5 presents exactly as local mode does, and Step 6
asks as local mode does **unless** the tab is run-marked and `conductor.autoPhase.reviewFindings` reads
on — then Step 6 fixes without asking (note 4). `close-catalogue.md`, *Auto-Phase*, states what
run-marked means and how the key is read. The close is the dispatch rule's. Only the scope changes
(decision 10):

1. **The diff is `<defaultBranch>...<feature branch>`** — the whole run, every unit landed in it.
2. **The reviewers look only between units.** Prepend to each agent stage's prompt (Step 3): `Review only problems
   between the units this run landed — mismatched interfaces, a contract one unit changed and another
   still assumes, duplicated or conflicting changes, ordering between migrations. Each unit was
   reviewed on its own already; do not re-review a single unit's internals.`
3. **Add every unit's unfixed findings.** Read each leaf's file and take every Activity Log line
   starting `Unfixed review finding:`; each is a finding of its stated severity, listed in Step 5
   under its unit's id beside the reviewers' own and offered with them in Step 6.
4. **Under `--run`, the close is Auto-Phase's** (ARC-0938). Step 6's findings question is a judgment
   on findings, not a phase transition, and no close takes it. `conductor.autoPhase.reviewFindings`
   answers it instead, on the user's behalf, because a run nobody is watching cannot stop for a
   judgment: on, Step 6 fixes the 🔴/🟡 findings without asking and records each fix; off, it asks
   and the run stops there once. The close is still the dispatch rule's entry 1, taken per
   `close-catalogue.md`'s *Auto-Phase* rule when `conductor.autoPhase.sourceControl` is on: option 2
   invokes `/asc --run`, which carries the marker into the landing. Off, or without `--run`, entry 1
   raises its picker as in any tab. **A red auto-fix withholds the take** (ARC-0956): when the test or
   lint run after the auto-accepted fixes fails, entry 1 is not taken for that run — print
   `Auto-Phase: withheld — auto-fix tests or lint failed` and entry 1 raises its picker as in any tab,
   so a fix that broke the build is never committed and landed unasked.

## Severity Scale

| Label | Meaning |
|---|---|
| 🔴 **Critical** | Correctness bug, security issue, or broken contract — blocks merge |
| 🟡 **Suggested** | Meaningful improvement that belongs in this work before merge |
| 🔵 **Info** | Awareness only — no action required, but worth knowing |

Do not invent intermediate levels. Each finding is exactly one of these three.

## Workflow

### Step 1 — Determine mode and gather the diff

**First, open the review as this tab's phase** (ARC-0705.5): call `mcp__conduit__begin_phase` with
`phase: 'review'` and the ticket the current branch names — the `Ticket: <project>/<id>` line of
`mcp__conduit__get_feature_branch` with no arguments (ARC-1005: by the Conduit id or the Jira key),
exactly as the empty-diff exit below derives them. It is how this session's context spend is charged as `review`
rather than as whatever the tab was opened for, and Step 7's `finish_phase('review')` returns it. In a
tab spawned as this ticket's Review tab it changes nothing, so it is never skipped on a guess about
where it is running; it never finishes the ticket's `work` run either, so a review typed into a Work
tab mid-implementation leaves that tab's work in flight. A branch with no ticket id — the ticketless
case, and PR mode on a peer's PR — skips it: there is no ticket to key the run on. A refusal or an
unreachable Conduit is reported in one line and does not stop the review.

**No argument — resolve the PR first.** Before gathering any diff, ask GitHub whether this branch already has one:

```bash
gh pr view --json number,url,state,headRefOid,baseRefName    # current branch's PR, if any
```

**A PR is found and its `state` is `OPEN`** → this run is PR mode on your own PR. `gh pr view` resolves a branch's PR whatever its state, so a `MERGED` or `CLOSED` answer is **not** a hit: reviewing a landed PR's diff in place of the live working tree is the exact inversion of what a bare run is for, and it would happen silently. Read `state` and require `OPEN`. Take `{PR number}` from that output and continue at the *Argument given* branch below, exactly as though the number had been typed: the same `gh pr diff`, the same existing-comment fetch, the same Step 6 own-PR path. Nothing further in this branch applies. The working tree is not consulted on this path — uncommitted changes are outside the PR and outside the review; say so plainly if `git status --porcelain` is non-empty, so the omission is visible rather than silent.

**Anything else** → local mode, below. One condition, not six: a missing `gh`, a non-zero exit, no authentication, no remote, a PR that is merged or closed, and simply no PR are all the same answer, and none of them is an error worth reporting.

**Local mode:** base branch defaults to the repo's main development branch (`develop`, falling back to `main` if `develop` doesn't exist) — no override argument; any argument at all means PR mode instead (see below).

**A child of a container that owns a feature branch is reviewed against that branch** (ARC-0882.3). Call
`mcp__conduit__get_feature_branch` with no arguments; when it answers `Feature branch: ref <name>`, `<base-branch>`
is that branch. It matches the container's branch by its Conduit id or its Jira key (ARC-1005), so never
re-derive the match by hand. The child lands into it, not into the default branch, so a diff against the
default branch would review every sibling already landed there as this child's code. Any other answer — no
container, `none`, `ambiguous`, `git`, or a refusal → the default rule above.

```bash
git branch --show-current                    # {HEAD_REF}
BASE=$(git merge-base <base-branch> HEAD)
git diff "$BASE"            # committed + working-tree changes, combined
git diff "$BASE" --stat
```

**If `git diff "$BASE"` is empty, that is a terminal outcome, not a bare stop** (ARC-0720). The run is over, but it writes before it ends — an exit that reports without recording leaves a review that happened and a row that says it did not. Report "No changes to review against `<base-branch>`.", then, in this order:

1. **Run Step 7.** Archive the run under `self`, mode `local`, all three finding counts zero, `**Outcome:** no changes to review against <base-branch>`. The Rules below already claim every run is archived, clean or not; this is the exit that used to be the exception. An empty diff is still an answer about the code, and the entry is the record of what was read.
2. **Settle the tab's review debt — but only where the empty diff actually means the branch is already contained in the base.** It has other causes that look identical from here: a worktree spawned moments ago that nobody has started work in, a branch whose only changes are untracked files (`git diff` reports nothing for a path git has never been told about), and a bare run standing on the base branch itself in the main checkout. Settling on any of those discharges a debt for code nobody reviewed. So require the whole premise before writing anything: `git rev-list "$BASE"..HEAD` empty **and** `git status --porcelain` empty **and** the current branch carrying a ticket id. The id is the branch's own — nothing reaches this session that carries one, the review spawn's prompt being the bare string `/arc-code-review`, so take `project` and `id` from the `Ticket:` line of `mcp__conduit__get_feature_branch` with no arguments, which reads this tab's branch by its Conduit id or its Jira key (ARC-1005) and never this worktree's folder name. With both in hand, call `mcp__conduit__update_ticket` with `mode: 'settle-review'` — it promotes `review_spawn_commit` into `reviewed_commit` and clears `review_pending`, through the existing mode, writing no other column. This is the **one exception** to the landing being the debt's sole settler; the exception and its reasoning are recorded in `arc_system/config/reference/close-catalogue.md`'s entry 1, under *"What settles the debt, and what makes the control read Development Done"* — read it there rather than from a restatement here. A branch the tool refuses (`carries no ticket id`) is the **ticketless** case (ARC-0676.8) and has no row to settle at all; a branch that has one but fails the commit-or-status check has a row that is still genuinely owed. Both archive, say in one line which of the two happened, and go on to step 3 without settling.
3. **Render the close**, resolved through `close-catalogue.md`'s dispatch rule like every other exit of this command. It specifies none of its own.

Otherwise, capture the combined diff as `{FULL_DIFF}`.

**Argument given (PR mode):** parse it as a PR number or URL (repo inferred from the URL, or the current git remote if just a number). Without a `--tab` marker, *Origin and PR Review tab* above runs first, and an origin call on another author's PR ends there. Then run in parallel:

```bash
gh pr view <PR> --repo <owner>/<repo> --json number,headRefOid,title,body,baseRefName
gh pr diff <PR> --repo <owner>/<repo>
```

Capture the full diff as `{FULL_DIFF}`, and the PR's head branch as `{HEAD_REF}`.

Also fetch existing review comments so a re-review is additive, not duplicative (ARC-0151):

```bash
gh api repos/<owner>/<repo>/pulls/<PR number>/comments --paginate
gh api graphql -f query='{ repository(owner:"<owner>", name:"<repo>") { pullRequest(number:<PR number>) { reviewThreads(first:100) { nodes { isResolved comments(first:1) { nodes { path line: originalLine body } } } } } } }'
```

The REST call has no `resolved` field — that only exists on the GraphQL `PullRequestReviewThread` type, hence both calls. From the two, extract every comment whose body starts with a recognized alert-callout marker (`> [!CAUTION]` → 🔴, `> [!WARNING]` → 🟡, `> [!NOTE]` → 🔵 — the same convention Step 6 posts with) into a working list of `{file, line, severity, resolved}`, matching each REST comment to its GraphQL thread's `isResolved` by file+line. This list feeds Step 4's reconciliation pass.

### Step 2 — Run the review pipeline

The tool set is not written in this file. It is a version 2 pipeline manifest (ARC-0971, ARC-1195.1): ordered stages, each a set of jobs that run in parallel, every job naming an engine — `script` (a `package.json` script, run through the repo's package manager), `command` (a raw argv), `eslint` or `tsc` (a script or command whose output is parsed into the finding contract below). The organization's pipeline is `<devRoot>/.conduit/config/<owner>/default-pipeline.json`, else the bundled `<CONDUIT_ROOT>/arc_system/config/review/pipeline.json` — ESLint on the changed files, then `tsc`, both as `command` jobs, the escape hatch, since Conduit's bundle cannot assume a repo's script names. A repository's `<devRoot>/.conduit/config/<owner>/<repo>/pipeline.json` merges over it **by id**: a job or stage of the same id replaces, `{id, disabled: true}` removes, a new stage is placed by `after` or appended. A leftover in-repo `.conduit/review-pipeline.json` is refused `legacy-manifest`. **Which files run is chosen in Settings** (ARC-1136), under each organization card's Repository Configurations block: the Default Landing Pipeline replaces `default-pipeline.json` and a repository's Landing Pipeline replaces its own `pipeline.json`, each by the bare name of a `.json` file directly in `<devRoot>/.conduit/config/<owner>/`, stored in settings.json's `landingPipelines`. A selected file that is missing exits 1 naming it, and a stored name that is invalid or collides exits 1 `invalid-selection` naming settings.json — never a fallback to the default. A repository whose **Use Landing Pipeline** is unchecked skips every job, reason `pipeline-off`, with `enabled: false`. Adding, removing or disabling a job is an edit to a manifest, never to this file. `scripts/review-pipeline.mjs` reads and runs it; `electron/reviewPipelineRules.js` states its schema and `electron/pipelineMerge.js` the merge. **The agent reviewers are not in the manifest**: they are native — the General reviewer, then one repo-type reviewer (Vercel/React when `package.json` names `next`, `react` or `react-dom`, Backend Services otherwise) — and always run.

Applies to every mode. Resolve `$CONDUIT_ROOT` (`echo $CONDUIT_ROOT` in bash, `$env:CONDUIT_ROOT` in PowerShell) — never a hardcoded path — and run the runner from the reviewed checkout:

```bash
node "<CONDUIT_ROOT>/scripts/review-pipeline.mjs" --repo "$(git rev-parse --show-toplevel)" --base "$BASE" --mode review
```

- **Local mode and unit mode** pass Step 1's `BASE`. **Parent mode** passes `$(git merge-base <defaultBranch> HEAD)`.
- **PR mode on your own PR** passes `$(git merge-base <baseRefName> HEAD)`, `<baseRefName>` from Step 1's `gh pr view` (`origin/<baseRefName>` when no local branch has that name).
- **PR mode on someone else's PR** adds `--no-tools` and passes `--base HEAD`: the working tree is not the PR's head, so a tool run here would lint the wrong code. Print exactly one line for it — `🟡 Tool stages skipped: this working tree is not the PR's head` — and none per job. The native agent reviewers still run against `{FULL_DIFF}`.

**A non-zero exit stops the review.** Exit 1 is a manifest that is unreadable or malformed: print `🔴 Review pipeline manifest invalid: <stderr>` verbatim. Exit 2, or the script absent at that path, is a runner that could not run: print `🔴 Review pipeline could not run: <stderr or the missing path>`. Either way **never fall back** — not to the bundled manifest, and not to any reviewer this file used to name — because a review that silently ran a different reviewer set than the one configured reports a coverage it did not have. Go straight to Step 7, `**Outcome:** pipeline failed — <that line>`, then the close as Step 1's empty-diff exit renders it.

**Exit 0 prints one JSON object**, whatever the run's result: `manifest` (`org`, the organization pipeline's path; `repo`, the repository pipeline's or `null`), `mode`, `enabled` (`false` when Settings turned the pipeline off for this repository), `result` (`passed`, `failed` or `passed-with-warnings`), `stages` (`id`, `status`, and `jobs`: `id`, `engine`, `status`, `allowFailure`, `reason`, `summary`, `findings`, `durationMs`), `findings`, `agents` (`name`, `promptPath`), `envNotice` (`null` when the repo's env layer loaded, else why the jobs ran without one — print it once as `🟡 <envNotice>`; ARC-1195.2: jobs get the layer's variables, `%KEY%` substituted in a `command` job's argv, and every value is scrubbed from the jobs' output; `manifest` and `agents` are not scrubbed). `--mode review` runs every stage and blocks nothing; the result is reported, not acted on (ARC-1195.3). **Review mode is advisory**: a failed blocking job holds nothing here — the gate it can raise is `/asc`'s Pipeline landing gate, from its own `--mode landing` run (`arc-source-control.md` step 4a) — its findings feed `{TOOL_FINDINGS}`, and the native agent reviewers run whatever the result. For each job print at most one line, named `<stage>/<job>`:

- `skipped` with reason `missing-tool` → `🟡 Stage <stage>/<job> skipped: <summary>` — a tool not installed in the reviewed repo or on PATH. A job skipped for an unmet `when` prints nothing.
- `failed` → `🔴 Stage <stage>/<job> failed: <summary>` — a tool that crashed, timed out or printed output its parser refuses, a script that exited non-zero, or findings at or above the job's `failOn`; `(advisory)` is appended when `allowFailure` is true. **The review continues** with every other job.
- `passed`, `not-run` and every other `skipped` print nothing.
- `enabled: false` → one line for the whole run instead, `🟡 Landing pipeline off for this repository (Settings)`: every job reads `skipped` with reason `pipeline-off`, `{TOOL_FINDINGS}` is empty, and the native agent reviewers still run.

Capture `findings` as `{TOOL_FINDINGS}` — a JSON array already in the finding contract, each finding carrying the `stage` (`<stage>/<job>`) that produced it — and `agents` for Step 3.

### Step 3 — Dispatch the agent stages in parallel

**Resolve `{PRE_LANDING_PATH}` first.** The General reviewer checks the diff against the rules an implementing session sweeps before `devdone` (ARC-0898), so its prompt names the file that states them. Resolve `<CONDUIT_ROOT>/arc_system/directives/pre-landing.md` from the same `$CONDUIT_ROOT` — never a hardcoded path, and never the reviewed worktree's own copy, which is frozen at its branch point. Inline that absolute path wherever a prompt says `{PRE_LANDING_PATH}`. If `$CONDUIT_ROOT` is unset or the file cannot be read, print exactly one line — `🟡 pre-landing.md unreadable at <path> — reviewers check rule headings only` — and dispatch anyway: the rule headings in the General prompt still name each check. The review is never skipped for it, and the failure is never silent.

For each entry in `agents`, in order, read the file at its `promptPath` and fill it: `{HEAD_REF}`, `{FULL_DIFF}`, `{TOOL_FINDINGS}` and `{PRE_LANDING_PATH}` from the steps above, and the line `[shared JSON output contract above]` replaced by the contract below. Launch **every agent simultaneously** with the Agent tool — never one after another. An empty `agents` list dispatches nothing; the tool findings alone go to Step 4. The tool findings are given to every agent so it does not re-report them; Step 4's dedup is the backstop, not the mechanism.

Every agent shares one JSON output contract, and the tool parsers emit the same shape:

```
Return findings as a JSON array. Each finding must have:
- "severity": "must-fix" | "should-fix" | "info"
- "category": "Correctness" | "Security" | "Performance" | "Test Coverage" | "Maintainability" | "Style/Convention"
- "title": one short sentence (≤ 10 words)
- "explanation": 2–4 sentences — what's wrong, why it matters, concrete suggestion
- "file": file path — required; for cross-cutting issues, pick the most relevant changed line in the diff
- "line": line number in the new file — required; always provide a line, never null
- "rule": optional — the exact pre-landing.md rule heading the finding falls under (e.g. "Stale prose"); omit it when no pre-landing rule applies

Return ONLY a JSON array. No prose before or after.
If no issues found, return: []
```

The stock prompts live in `<CONDUIT_ROOT>/arc_system/config/review/prompts/` — `general.md` (the General Code Reviewer, carrying ARC-0898's pre-landing checklist), `react.md` (Vercel / React best practices) and `backend.md` (Backend Services).

### Step 4 — Aggregate and deduplicate findings

1. **Deduplicate** — Step 2's tool findings and every agent's findings are one list. Where two flag the same file + line for the same issue — two agents, or an agent repeating a tool finding it was told not to — merge them into one entry, taking the higher severity and keeping the tool's `stage` when one of the two came from a tool.
2. **Map severity** — `must-fix` → 🔴 Critical, `should-fix` → 🟡 Suggested, `info` → 🔵 Info.
3. **Reconcile against existing reviews (ARC-0151, PR mode only)** — using Step 1's `{file, line, severity, resolved}` list:
   - Drop any new finding whose file+line+issue matches an existing **unresolved** 🔴/🟡/🔵 comment — it's still open feedback, don't post a duplicate.
   - Treat a finding as **already closed**, not re-flagged, if either its matching existing comment is marked resolved on GitHub, **or** the previously flagged code is no longer present in the current diff. Closed findings are silently dropped, not re-surfaced.
4. **Sort** — Critical first, then Suggested, then Info.

### Step 5 — Present findings in the terminal

Always show findings before taking any action, in both modes:

```
Review of <branch or PR> vs <base>  (stages: <every stage that ran or was dispatched, in manifest order>)

🔴 Critical (N):
  - <title>  (<file>:<line>) — <one-line explanation>   [<stage>, for a tool finding]
🟡 Suggested (N):
  - <title>  (<file>:<line>) — <one-line explanation>
🔵 Info (N):
  - <title>  (<file>:<line>) — <one-line explanation>
```

If there are no 🔴 or 🟡 findings, report clean and continue to Step 7 to archive the run, skipping Step 6 entirely. 🔵 Info findings are never fixed; they're listed for awareness only.

The close of a clean run depends on the mode. **Local mode, or PR mode on your own PR:** the implementation entry under the catalogue's Test 2 self-review exception — option 1 absent, option 2 `Execute ARC Source Control?` offered while something is still unlanded, then `Do Nothing (Idle)`. **PR mode on someone else's PR:** the pickerless form — header literal, summary, Stop — since nothing of this checkout's is under review. Do not improvise a closing question in its place: "do not prompt further otherwise" above means no prompt *of this command's own*, and never meant no close.

### Step 6 — Act, per mode

**This step specifies what happens on each answer. It does not specify how the turn ends, and it asks nothing in prose.**

- **Every question goes through `AskUserQuestion`.** Each branch below names its question and its options; render them through the tool, never as a `(y/n)` sentence in the body. This is the same rule the close carries, applied one layer up: a question asked in prose is a question the user answers by typing rather than choosing.
- **The close is `arc_system/config/reference/close-catalogue.md`'s, resolved through its dispatch rule.** This file names no header literal, no summary shape and no picker of its own. It used to name all three — a `Fixes staged:` block with a hand-off sentence under it — and that is precisely the per-command divergence the catalogue exists to end. Read the catalogue and let it resolve; the per-command table there already rules on this command by name.

**Which entry that resolves to, stated once so no branch below has to:** a run that fixed something changed code, so Test 1's step 1 takes it to the **implementation entry** — with option 1 absent, because this command's own run is what flipped the work from unreviewed to reviewed and option 1 is offered only while it is unreviewed. The survivors renumber from 1. A run that fixed nothing — clean, or the user declined — changed no code, but reaches the same picker through the catalogue's Test 2 self-review exception, with option 2 still subject to its ordinary unlanded condition. The exception does not reach the empty-diff exit or a peer-PR review, which stay pickerless. The summary token is `<workSummary>`, not `<fixSummary>`: that one belongs to `/arc-pr-comments` and is built from review *threads* and a commit sha, neither of which exists here.

**Local mode:** if there are 🔴/🟡 findings, ask whether to fix them:

| Question | Options |
|---|---|
| `Fix the N findings locally?` | `Fix them` · `Leave them` |

🔵 Info findings are never offered, in any mode — they are awareness-only, so an option that would fix them misdescribes what it does. Count only the 🔴/🟡 in `N`.

**The question is not asked in Parent mode when the tab is run-marked and `conductor.autoPhase.reviewFindings` reads on** (*Conductor modes*, note 4; the read rule is `close-catalogue.md`'s *Auto-Phase*). In its place print `Auto-Phase: Fix them (auto-accepted)` and run the `Fix them` branch below, unchanged — the same subagent prompt, the same test-and-lint step, the same `git add`, the same `<workSummary>`. There is no second fix mechanism. Only 🔴/🟡 findings are fixed; 🔵 findings are still never fixed. After the tests and lint, write one `update_ticket` `log-entry` on the parent ticket per fixed finding — `Auto-fixed review finding: <🔴|🟡> <title> (<file>:<line>) — <what changed>`, the mirror of `Unfixed review finding:` — so the Activity Log records what was fixed. A finding a fix subagent reports it could not or did not fix is recorded as `Unfixed review finding: <🔴|🟡> <title> (<file>:<line>) — <why it was left>` instead, so every finding the auto-accept took leaves exactly one line. A fix whose tests fail is still staged and still recorded, and the failure is reported in `<workSummary>` exactly as `Fix them` reports it — but a failed test or lint run withholds the Auto-Phase take of entry 1 for that run: print `Auto-Phase: withheld — auto-fix tests or lint failed`, and entry 1 raises its picker as in any tab, so a red fix never reaches `/asc --run` unasked (note 4; `close-catalogue.md`, *Auto-Phase*, entry 1). In every other tab, whatever `reviewFindings` stores, the question is asked.

On `Fix them`, group findings by file and launch **parallel subagents** (one per file/group) to fix them:

```
Fix the following review issue(s) in {FILE}:
[For each finding: Issue/Line/Category/What's wrong]
Read the file first, understand the surrounding context, then make the targeted fix.
Do NOT touch unrelated code. Do NOT add comments unless the fix itself requires explanation.
After fixing, confirm the change is correct and report what you changed.
```

Then: run the project's test + lint commands for the affected area (report results honestly, including failures), `git diff --stat`, then **stage only** — `git add <changed files>`.

What to report is the catalogue's `<workSummary>`: what was fixed and why, the files staged, and the test/lint outcome including any failure. The block that stood here — a `Fixes staged:` header with a fixed four-line shape and `Staged and ready for your review. Commit + push are yours to make.` under it — is gone, header and hand-off sentence together. It was this command's own close, written before there was a catalogue, and it made an `/arc-code-review` turn end differently from every other turn that fixed code.

**Never commit or push in local mode.** That is unchanged and is not softened by the close offering `Execute ARC Source Control?`: the command does not commit, and a user selecting that option is invoking `/asc` themselves — which is the catalogue's second guarantee working as specified, not an exception to this rule.

**PR mode, own PR** (current branch = PR's head branch): the same fix-and-stage flow as local mode above, ending the same way. **This branch asks nothing extra of its own.**

What stood here was a composed commit message under a `Suggested commit message:` heading and a `Stage, commit, and push? (y/n)` prompt, on the reasoning that a fix to an open PR is meant to update it. Both are withdrawn, and the close replaces them rather than being added alongside them — its option 2, `Execute ARC Source Control?`, *is* that question, asked in the one shape that ends in the right place:

- **The catalogue forbids the composed message directly** — "do not compose a commit message or present staged files for approval. `/asc` derives all of that properly, and a hand-rolled version competes with it." A message composed here is a second derivation that can disagree with the one that actually lands.
- **A prompt authorizing `git push` from inside this command is the guarantee it was written against.** `/asc` is the only route by which work commits and lands, and it is never self-initiated — the user selecting option 2 is the invocation.
- **Updating the open PR is what `/asc` already does**, and it reads `get_landing_policy` itself to decide how. Resolving that here would put a policy decision in a command whose subject is review findings, which is why the catalogue removed policy resolution from the close in the first place.

So: fix, verify, stage, and stop. Never `git commit` or `git push` from this command, on any path, in any mode — unit mode's one fix commit, unpushed, is the single exception (*Conductor modes*).

**PR mode, others' PR:** build the GitHub review payload —

```json
{
  "commit_id": "<head commit SHA>",
  "event": "COMMENT",
  "body": "",
  "comments": [
    { "path": "<file>", "line": <line>, "side": "RIGHT", "body": "<inline comment>" }
  ]
}
```

Top-level `body` is a severity matrix only (`| Severity | Count |` table), or `"✅ LGTM — no issues found."` if `comments` is empty. Each inline comment uses a GitHub alert block matching severity:

```
> [!CAUTION]
> **Critical — <Category>**
>
> <Explanation. Can include a code block if helpful.>
```
(`[!WARNING]` for Suggested, `[!NOTE]` for Info — same shape.)

Ask before posting, through `AskUserQuestion` and not as a prose prompt:

| Question | Options |
|---|---|
| `Post N findings to PR #<number> as inline comments?` | `Post them` · `Do not post` |

This one is a **gate, not a close** — it is asked mid-workflow, before the posting step it authorizes, and the turn goes on afterwards to Step 7 and then to the catalogue's close. A peer review edits no local code, so that close is the pickerless form.

On `Post them`: write the JSON to `/tmp/pr_review_<PR number>.json`, then

```bash
gh api repos/<owner>/<repo>/pulls/<PR number>/reviews --method POST --input /tmp/pr_review_<PR number>.json
```

Confirm posted by printing the review URL. If no findings: post nothing and report "LGTM, no issues found" instead — don't post a review just to say so.

### Step 7 — Archive the run (every mode, every outcome, including clean)

Unlike `arc-pr-comments` (which triages comments that already exist on a PR), this command *generates* the findings itself — and until now, nothing about a self-review run was kept anywhere once the terminal scrolled past it. That's a real gap for Vector 12 (Codify Repeatable Patterns as Procedures) and for Autogenesis: recurring findings across runs are exactly the kind of signal both are meant to catch, and they can't catch what was never recorded. Archive every run, clean or not — a string of clean self-reviews on a given area is as pattern-worthy as a string of the same recurring finding.

**Where it goes**, under the same `<real-data-root>` resolution every other ARC command uses (`arc-init.md`'s "Data paths"):

- **Local mode, and PR mode on your own PR** (both are you fixing your own code) → `self`:
  ```
  <real-data-root>/arc_system/data/arc-code-review/self/<project>/<branch>-<date>.md
  ```
  `<branch>` is `{HEAD_REF}` with `/` replaced by `-` (a literal `/` would create a spurious subdirectory); `<date>` is today's, `YYYY-MM-DD`. One file per branch per day — append a new `### HH:MM` entry rather than overwriting if this branch gets reviewed more than once in a day (rare, but the file format handles it either way).

- **PR mode on someone else's PR** → `peer`:
  ```
  <real-data-root>/arc_system/data/arc-code-review/peer/<project>/pr-{PR_NUMBER}-<date>.md
  ```
  Same day-file-with-timestamped-entries shape as `self`, keyed by PR number instead of branch — a PR under active review can reasonably get more than one pass in a day (an automatic Copilot-style pass and an actual human-triggered peer-review pass are both plausible on the same day), and each needs its own distinguishable entry rather than one clobbering the other.

`<project>` resolves per `arc-init.md`'s "Project" rule — the main checkout's folder name, never a worktree's. Create directories on first write. Same gitignore treatment as `arc-pr-comments`' `pr-review-plans/` archive — structure tracked (`.gitkeep`), content not, since this is local working state, not shipped source.

**This directory is an archive — never delete from it.** Read-append-write: if today's file for this branch/PR already exists, append a new entry; otherwise create it. When a pattern shows up across several accumulated entries, write it up per Vector 12 rather than leaving it implicit in the archive.

**Entry format** (one `###` block per run, appended to the day-file):

```markdown
### HH:MM — {mode}

**Stages:** {each stage as `<name>: <status>`, comma-separated, in manifest order | none — pipeline not run}
**Manifest:** {repo | default}
**PR:** {url, or "local — no PR" for local mode}
**Findings:** 🔴 {n} / 🟡 {n} / 🔵 {n}
**Outcome:** {clean | no changes to review against <base-branch> | pipeline failed — <line> | fixed & staged | fixed, committed & pushed <sha> | posted as PR review <url> | LGTM posted}

{One line per finding: `- 🔴 <title> (<file>:<line>, <category>[, rule: <heading>])` — the `rule:` part only when the finding carries a "rule". Omit this list entirely for a clean run.}
```

`{mode}` is one of `local`, `PR (own)`, `PR (peer)`, `unit`, `parent`. `**Stages:**` records every stage Step 2 reported and its status — `skipped` and `failed` included, so a run that lost a stage says so in the archive — and reads `none — pipeline not run` on the empty-diff exit, which reaches this step straight from Step 1. A run whose pipeline exited non-zero records `none — pipeline not run` too, and its Outcome carries the reason. This step runs once, at the very end, after whichever branch of Step 6 actually executed (or immediately, for a clean Step 5 outcome that skipped Step 6 entirely, or for Step 1's empty-diff exit, which calls in here before it settles and closes) — it observes the final outcome, it doesn't gate or block on anything.

**After the archive write, call `mcp__conduit__finish_phase` with `phase: 'review'`** (ARC-0738.1a), so
this Review phase is not left in flight to be offered as a resume on the next launch. Every exit that
reaches this step calls it, the empty-diff exit included. A `cleared: false` answer is expected only
when Step 1 opened no run — a ticketless branch, a peer's PR, or a `begin_phase` that was refused or
could not reach Conduit — and is not an error.
When Step 1 opened a run, pass that same `project` and `id`, so the finish clears this review's run
rather than whatever run the tab opened last; a finish that clears it also returns the tab's context
spend to its spawn type (ARC-0705.5).

## Rules

- **Present before acting** — always show findings in terminal first. Never fix or post without confirmation — except in unit mode, which fixes and commits unasked under the run's consent, and in a run-marked Parent mode tab with `conductor.autoPhase.reviewFindings` on, which fixes and stages unasked (*Conductor modes*). Findings are still shown first in both.
- **Local mode never touches GitHub and never commits/pushes** — stops at staging. Step 1's PR lookup is not local mode: it is what decides which mode a bare run is, and reaching local mode is what happens when it finds nothing. Neither does PR mode on your own PR: no mode of this command pushes or lands, and only unit mode commits.
- **PR mode on your own branch** runs the same path and stops in the same place; the close's `Execute ARC Source Control?` option is how it reaches a commit, and only if the user picks it.
- **PR mode on someone else's PR** posts inline comments only — never edits their code, never a summary comment.
- **One review call, not many** — the single `POST /pulls/{pr}/reviews` endpoint, `body: ""` plus `comments[]`. Never `gh pr comment` per finding.
- **Re-reviews are additive, not duplicative (ARC-0151, PR mode)** — always reconcile against existing 🔴/🟡/🔵 comments from a prior pass before posting; never re-flag an issue that's already open (unresolved) or already closed (resolved, or the flagged code is gone).
- **No severity inflation** — a nitpick is 🔵 Info, not 🟡 Suggested.
- **🔵 Info findings are never fixed** — awareness-only in every mode.
- **Verification gaps are explicit** — if tests/lint couldn't run, or a fix is unverified, say so plainly.
- **This command specifies no close** — `close-catalogue.md` does, resolved through its dispatch rule (Step 6 states which entry that lands on and why). Never render a `Fixes staged:` block, a hand-off sentence, or any other ending of this command's own devising.
- **Every question goes through `AskUserQuestion`** — the fix offer and the post offer, both of which were `(y/n)` prose until this rule existed.
- **Every run is archived (Step 7)** — clean or not, local/own-PR under `self`, others'-PR under `peer`. This is observational, not gated on confirmation — it never blocks or delays the act-per-mode steps above.
