**Summary:** Audit tickets for status drift and missing summaries, or a whole codebase for health (`review:<repo>`).

Audit tickets in scope against several independent invariants — reconcile status against reality, and check for missing derived content — then report drift/gaps found. This does **not** silently rewrite any ticket. It produces a findings report; changes only happen after the user confirms which findings to act on, always through the appropriate mechanism (`mcp__conduit__set_status` for status flips, per `CLAUDE.md`'s hard rule; a direct file write for a generated `## Brief Description`), with a real Activity Log entry explaining the audit's reasoning either way. The one ticket write that needs no confirmation is the log entry every 🔴 receives (Step 4), which records the finding and changes no status.

Deliberately one command, not a growing pile of narrow one-off commands for each kind of housekeeping check — the checks below share the same scope/report/confirm/act skeleton and, where possible (see the summary check), reuse work Step 2 is already doing rather than re-reading every ticket per check.

**One argument switches domains entirely** (ARC-0545). `arc-audit review:<target>` audits a *codebase* — dead code, bloat, verbose comments, unused variables and imports, duplication — and emits a staged remediation plan, filing nothing and changing nothing. It shares none of the machinery below: see Step 0a for the dispatch and the `# Review mode` section at the end of this file for the pass itself. Everything from here to Step 4 is the ticket audit and is unaffected by that mode's existence.

Several independent things matter here, not just one:

- **Silently completed** — carrying `active`, `blocked` or `onhold`, but the work is actually done *and* pushed to `origin/main`. The ARC-0019 incident described in `CLAUDE.md` is exactly this failure mode.
- **Completed but not landed** — carrying `complete`, but the work backing it is uncommitted, only local, or otherwise absent from `origin/main`. Marking something complete doesn't make it true; this catches the mismatch before it causes confusion later (e.g. someone assuming a `complete` ticket's code is safely on the remote when it isn't). **`devdone` is not this finding** (ARC-0684) — that status asserts the developer finished, not that anything landed, so unlanded `devdone` work is the status working as designed.
- **Devdone, landed, and unaccepted** — carrying `devdone`, with the backing work verifiably on `origin/main`. Not drift: `devdone` means exactly "finished, awaiting acceptance," and the acceptance is the user's to give. It is reported because a ticket can sit there indefinitely once the session that finished it is gone, and nothing else surfaces it — this command's job here is to put it back in front of the person who has to decide, never to advance it itself, attended or unattended. The Docket's Ticket Cleanup (ARC-1275) is the one path that advances a 🔵, and only when the user clicks it: it completes and archives each 🔵 whose work it verifies on the default branch, and refuses one with open Acceptance Checklist items.
- **Missing `## Brief Description`** (ARC-0055) — a ticket has no short gist section for the Docket tooltip to show by default. Not a status problem, and not reported alongside the 🟡/🔴/🔵/⚪ classification below — its own small category, its own confirm step, its own action (generate and write the section, not a status flip).
- **Untagged** (ARC-0110) — a ticket has no tags at all, so it can never contribute to ARC-0109's tag-driven clustering. Also its own category: no dictionary is pre-authored, so this check *proposes* tags rather than checking against a fixed spec, and it's the one check that also surfaces cross-ticket tag frequency for the user to spot near-duplicates worth merging.
- **Unscored** (ARC-0130) — a real (non-Epic) ticket has no `complexity` value, so it can't contribute a sizing signal to any future capacity-aware clustering/splitting. Its own category: proposes a score against the 1/2/3/5/8 scale documented in `ticketing.md`, never scores an Epic (a container, not a unit of work — see that same section).
- **Hierarchy violations** (ARC-0389) — a ticket's `type`/`parent` pairing breaks one of `ticketing-structure.md`'s three hierarchy rules (a Subtask hanging directly off an Epic, a Story under a Task, etc.), or an Epic has no children of a type an Epic can actually parent. Since ARC-0531 the same pass also reports **store-integrity** breakage: a `parent:` that names a ticket which does not exist, and an id claimed by more than one file — the two traces a ticket destroyed by a concurrent write leaves behind. Since ARC-0471 it also reports a **chain-order conflict**: a subtask chain whose id order and `task_deps` edges disagree about what runs first, which is what a mid-chain insertion left half-done looks like. Since ARC-0602 it also reports an **ancestor dependency**: a `task_deps` edge running from a ticket to its own parent or further up the chain, the direction a container's status cascade already runs the other way. Its own category, and the only one that needs the *whole* corpus rather than one ticket at a time — a pairing is only checkable once both ends are known. Report-only, always: no ticket is ever silently re-typed or re-parented (see Step 4).
- **Chronicon gaps** (ARC-0213) — a ticket's status-change history (`## Activity Log`'s automated "Status changed to..." / "Status cleared" lines — ARC-0456.2, two wordings for the same kind of event, both read by `parseStatusChangeEvents`, each ending in an origin tag — `(agent)`, `(Docket)`, `(rollup)`, `(file edit)`, or `(automated)` on lines written before ARC-0752) has an event with no matching entry in Chronicon (the ticket's own project day-files, `arc_system/data/chronicon/<project>/` — ARC-0815.2), either because it predates Chronicon entirely or because a best-effort write silently failed. Its own category: proposes backfilling the missing entries into that project's day-files (creating whole day files when needed), never touches the ticket file itself — see `chronicon.md`.

- **Broken tickets** (ARC-0481.3) — a ticket file Conduit cannot read at all: written in the retired `**Field:**` bold-run form, or with a frontmatter block that does not parse. Its own category, and the only one whose subjects are **invisible to every other check here** — a broken ticket was skipped by the parser, so it has no `tasks` row and never appears in a DB-derived list. Splits into what can be repaired mechanically and what cannot: the retired form lifts into frontmatter by the same transform the one-shot migration used, while a malformed or truncated file is reported with what could and could not be read and is **never** auto-repaired. This is the only cheap check with a destructive apply branch — it rewrites a ticket file wholesale — so it inherits Step 4's confirm-first posture rather than being granted an exception for convenience.

- **Duplicate clusters** (ARC-0535) — two or more tickets whose titles are a high-confidence match (`isHighConfidence(titleOverlap(a, b))`, title only). Its own category, corpus-level like the hierarchy pass rather than ticket-at-a-time, and the retrospective form of the prior-art check `create_ticket` now runs at filing time. Report-only, always: a cluster is a prompt to look, not a verdict, and "these are genuinely distinct" is a common correct answer (see Step 2.9).

- **Boot-cost deviation** (ARC-0490) — what a session costs before the user has typed anything moved, in one of the transcript cohorts, by more than noise. Not a ticket check at all: it reads Claude Code's own session transcripts, not `arc_system/data/tasks/`, and it is the only check here that runs **unconditionally on every pass** rather than being offered in Step 0.5. Report-only, always, with no apply branch in either mode — see Step 2.7.

## Unattended mode (scheduled/cron runs)

Applies whenever this run was fired by Conduit's own scheduled trigger
(`main.js`'s `checkArcAuditSchedule`, ARC-0193) or the invoker explicitly says
this is an unattended/scheduled run with nobody present to answer prompts.
Three things change from the normal interactive flow, all because there's no
human available partway through to click anything:

- **Step 0.5's picker never fires** — go straight to whichever checks the
  invoker named (the scheduled prompt currently names status-drift
  reconciliation, missing-summary backfill, and complexity scoring; skip tag
  bootstrap, Chronicon reconciliation, the hierarchy pass, the duplicate sweep and
  broken-ticket recovery unless told otherwise — and for that last one see Step 4, whose apply
  branch rewrites a ticket file wholesale, which is not a thing to do with nobody
  present). **Step 2.7's boot-cost check is not one of the selectable
  ones** and runs here too, exactly as it does interactively — it is named in
  the scheduled prompt only so that enumeration doesn't read as excluding it
  (ARC-0490). Its baseline-advance rule is the same unattended as it is
  interactively: only a harness-attributed deviation advances anything.
- **Step 3's confirm-before-act question never fires either** — apply every
  finding from every check that ran, per Step 4, automatically. This is the
  one deliberate exception to this command's normal "report, don't act"
  posture (see the summary at the top) — the overnight run only exists to
  have results ready by morning, and a report nobody can act on until then
  defeats that purpose. A real Activity Log entry (or Chronicon backfill) is
  still written for every applied item, same as the interactive path —
  auto-applied is not the same as undocumented. The run applies Step 4 first,
  then prints Step 3's digest once, its action groups past-tense, ending
  `Details on request.` That digest is also Step 4's post-apply summary, so
  nothing is printed a second time. The long form is never written to a file
  and is asked for in the scheduled tab (ARC-0788).
- **No subagent delegation of any kind.** Process every in-scope ticket
  directly in the main session, sequentially, file by file — no `Agent` tool
  calls, no parallel batches, for either the read/verify work or the apply
  step. This is slower (acceptable — the run has all night) in exchange for
  removing any chance of a subagent taking an unsupervised, uncorrectable
  action while nobody's watching. This restriction is specific to unattended
  runs.

A normal, user-invoked run keeps the full interactive picker and
confirm-before-act flow, and may delegate Step 2's per-ticket read/verify
work to **at most 2** parallel subagents to keep it fast (e.g. splitting a
large batch of complexity proposals in half) — never more than 2, and only
for read/investigate/propose work, never for the write-side of Step 4
(status flips, ticket edits) which always happens directly, one call at a
time, so its own Activity Log trail stays coherent.

## Step 0a — Review mode (`review:<target>`, ARC-0545)

**Check the invocation argument before anything else in this command.** If the argument is shaped
`review:<target>`, this is not a ticket audit at all: skip everything below and go straight to the
`# Review mode` section at the end of this file, which is self-contained and returns to nothing.
Steps 0 through 4 do not run on that path — not the scope sweep, not Step 0.5's picker, not Step
2.7's boot-cost check, not Step 4's apply branch. None of them is skipped conditionally partway
through; the review path never enters them at all.

**Any other argument, or none, is the ticket audit** — continue to Step 0 unchanged. The `review:`
prefix is the whole discriminator, and it is required: a bare repo name (`arc-audit conduit`) is not
review mode, and is treated the way this command has always treated an explicit narrowing (Step 0's
last paragraph). Two modes, one command, no blending — a `review:` run never reconciles a ticket, and
a ticket run never reads source.

## Step 0 — Determine scope

**Ticket files always live under Conduit's real data root, never under the current working
directory** — `<real-data-root>/arc_system/data/tasks/<project>/`, same rule `arc-init.md` states as a
hard invariant. **This is not necessarily `CONDUIT_ROOT`** — a dev checkout's data root is
`CONDUIT_ROOT` itself, but a packaged install's real data root is the OS userData convention instead
(see `arc-init.md`'s "Data paths" for the exact resolution rule and per-OS
paths). This matters even more when this
command is invoked as a standalone global Skill (no surrounding `arc-init.md` context already loaded
to anchor that) than when it arrives via the `SessionStart` hook — resolve `arc_system/data/...`
explicitly per that rule, not cwd, regardless of how you got here (`arc_system/config` — commands,
directives — is simpler: that one always resolves against `CONDUIT_ROOT` directly, dev or packaged).
If you don't already know
`CONDUIT_ROOT` from context, read it from the environment (`echo $CONDUIT_ROOT` in bash, `$env:CONDUIT_ROOT`
in PowerShell) — Conduit sets it dynamically on every terminal it launches, alongside `CONDUIT_ACTIVE`,
and it varies per install/machine.

**Scope is deliberately dumb and fixed: every ticket file under
`<real-data-root>/arc_system/data/tasks/`, recursively, across every project subfolder, in one sweep —
always.** There is no per-project bucket selection, no deriving `<project>` from cwd, and no asking
"which project" for this default case — that entire notion of scoping to one project's bucket was
removed. *Finding* tickets is always this one fixed, unscoped sweep; whether each one's status can
actually be *verified* against git ground truth is a separate question, handled in Step 1/2 (only
possible for whichever project matches the current repo — everything else gets an honest ⚪
Inconclusive rather than a guess).

**Exclude `cross-repo/`** — those are orchestration hub tickets (subtask tables, cross-repo sequencing),
not real per-project work items, same reason they don't appear in the Docket UI either. **The broken-ticket
check (Step 2.8) is the one exception and sweeps `cross-repo/` too** — that exclusion exists because hub
tickets are orchestration rather than work items and every other check here is about work-item state, and a
file-integrity check is not. A broken hub ticket is still broken and still invisible to Conduit. The override is
narrow: it applies to that check alone and changes nothing about this step for the others. Every other
subfolder is in scope, without exception, regardless of whether it looks empty, stray, or unfamiliar —
don't second-guess or filter based on folder name.

The only narrowing that ever applies is an explicit one **the user gives when invoking this** (e.g.
"just check the ARC-0032 subtasks") — never an automatic guess or an "asking which bucket" step.

List the in-scope files first and show the count before doing any per-ticket work, so the user can redirect before you burn time on a full sweep.

## Step 0.5 — Choose which checks to run

`arc-audit` bundles independent checks, not all equally expensive — status-drift reconciliation
requires a `git fetch` plus per-checklist-item evidence hunting (the costly part), while the
others just piggyback on the ticket read Step 2 already does. Running everything on every
invocation wastes time when the actual intent is a fast, focused pass. Ask interactively (Vector
22 — a picker, not a flag the user has to remember to type).

**Ask as two separate questions, never one — the picker tool this runs against caps every question
at 4 options, and the full check list has 5.** Splitting status-drift out on its own (rather than an
arbitrary 4-and-1 split) also matches its own cost profile: it's the one check expensive enough to
warrant its own explicit yes/no, while the other four are uniformly cheap and genuinely optional
add-ons to bundle together.

> "Run status-drift reconciliation this pass? (🟡/🔴/🔵/⚪ — `git fetch` + per-checklist-item evidence
> hunting, the expensive check)"
> - Yes
> - No

> "Which of these cheap checks should also run this pass? (select any — none is a valid answer,
> same as a normal full sweep means selecting all of them)" — `multiSelect`:
> - Missing-summary backfill
> - Tag bootstrap pass (the right choice for a fast iterative pass while bootstrapping the tag
>   dictionary, see ARC-0110)
> - Complexity scoring pass (scores unscored non-Epic tickets against the 1/2/3/5/8 scale, see
>   ARC-0130)
> - Reconcile Chronicon (backfills missing Chronicon day-file entries for status changes not yet
>   recorded, across a ticket's full history, see ARC-0213)

Then a third question, on its own for the same 4-option cap reason (ARC-0389, ARC-0481.3, ARC-0535) —
these three checks are cheap but structurally unlike every other one here, and unlike each other only
in what they read. None of them works ticket by ticket the way Step 2's loop does: one reads the
corpus as a graph, one reads the corpus as a set of head regions to intersect, and the third reads
files that loop cannot parse at all. This question is now at the picker's four-option cap; a fourth
corpus-level check needs its own question rather than a fifth entry here.

> "Which of these corpus-level checks should also run this pass? (select any — none is a valid
> answer)" — `multiSelect`:
> - Hierarchy pass (checks every type/parent pairing against `ticketing-structure.md`'s three rules,
>   plus Epics with no valid children, dangling `parent:` references, ids claimed by more than
>   one file, and subtask chains whose id order and dependency edges disagree — report-only,
>   nothing is ever re-typed, re-parented, renumbered or rewired)
> - Broken-ticket recovery (finds ticket files Conduit cannot read — retired `**Field:**` format, or
>   frontmatter that does not parse — and repairs the recoverable ones on confirmation, see ARC-0481.3)
> - Duplicate sweep (clusters tickets that name the same artifact or share title words and a tag, to
>   surface duplicates already on the docket — report-only, nothing is ever merged or closed, see
>   ARC-0535)

This selection (all three questions combined) gates the rest of the command:
- **Step 1** (git ground truth) only runs if Status-drift reconciliation is selected.
- **Step 2**'s per-ticket loop still reads each in-scope ticket once regardless — every selected
  check needs that read — but only does the sub-work for checks actually selected.
- **Step 2.8**'s broken-ticket sweep only runs if Broken-ticket recovery is selected, and it does not
  use Step 2's per-ticket read at all — its subjects are precisely the files that read cannot parse.
- **Step 2.9**'s duplicate sweep only runs if Duplicate sweep is selected. Like 2.8 it does its own
  filesystem pass rather than using Step 2's read, because it needs one specific slice of every
  ticket (title + `## Brief Description`) rather than the whole of each.
- **Step 3** only reports sections for checks that ran.
- **Step 4** only offers to act on findings from checks that ran.

Step 2.7's boot-cost check sits outside this selection entirely — it is never
offered, never gated, and runs on every pass regardless of what is picked
here or of whether anything is (ARC-0490).

**Review mode is not one of these checks and never appears in this picker** (ARC-0545). It is a
different domain — source code rather than ticket records — reached only by an explicit
`review:<target>` argument, which Step 0a has already dispatched before this step is read. Adding it
as a fourth question's option would offer a whole-repo pass to someone who asked for a ticket sweep,
and would put a source-code finding in the same report as a status drift. The two modes stay
separate.

A tags-only pass (just the third box checked) is the expected shape for iterating on the tag
dictionary during ARC-0110's bootstrap phase — no git fetch, no checklist evidence-hunting, just
a fast read-propose-confirm loop across every in-scope ticket.

If only one check is selected, skip straight to it — don't perform setup work (e.g. Step 1's git
fetch) that only an unselected check needed.

## Step 1 — Establish remote ground truth once, up front

**Only runs if Status-drift reconciliation was selected in Step 0.5.** Skip this step entirely
(and Step 2's evidence-hunting sub-steps) if it wasn't.

This step is now **per-project**, not a single global run — scope (Step 0) spans every project's
tickets in one sweep, and each ticket's `project` field may point at a different real repo entirely,
somewhere else on disk that this location doesn't necessarily know about. Group in-scope tickets by
`project` first. For whichever project matches the **current working directory's own repo** (resolved
per `arc-init.md`'s "Project" rule), run once:

```
git fetch origin
git log origin/main..HEAD --oneline     # local commits not yet pushed
git status --short                       # uncommitted/untracked changes
```

Anything showing up in either of the last two commands is, by definition, **not landed in the remote** — no per-file digging needed to know that much. Keep this output around; you'll cross-reference it per ticket rather than re-running it.

For tickets belonging to **any other project**, there's no repo present here to check — don't guess at
landed/not-landed for those; Step 2 classifies them ⚪ Inconclusive instead, with the honest reason
("different repo, not checkable from this location"), rather than silently assuming either way.

## Step 2 — Per-ticket reconciliation

For each in-scope ticket, in order (most recently modified first is a reasonable default — status drift is more likely on tickets nobody's touched in a while, but recently-edited ones are cheapest to verify while context is fresh; use judgment):

1. Read the ticket — `## Acceptance Checklist` and `## Activity Log` are the load-bearing sections; `## Detailed Description` gives context for what "done" means. Do this regardless of which checks are selected — every one of them needs this read.

Steps 2-5 below only apply **if Status-drift reconciliation was selected in Step 0.5** — skip them
entirely otherwise and move straight to step 6.

2. If this ticket's `project` isn't the one Step 1 ran git verification for, skip straight to classifying
   it ⚪ **Inconclusive — different repo, not checkable from this location** and move to the next ticket;
   don't spend time evidence-hunting for a verification you can't actually complete.
3. Otherwise, for each checklist item, go find the evidence — don't assume from the ticket text alone (Vector 10, Turn Over Every Stone). Grep for the function/file/behavior it describes, read the relevant code, and form a real judgment on whether it's actually implemented. This is the expensive part; don't skip it by pattern-matching on filenames alone.
4. Cross-reference whatever files back that judgment against Step 1's output:
   - Tracked, committed, and outside the `origin/main..HEAD` range → landed.
   - Appears in `git status --short` (modified/untracked) or only within `origin/main..HEAD` (local-only commits) → not landed.
5. Classify:
   - ✅ **Consistent** — status matches reality. Don't report these individually; just count them.
     **A blank (`none`) or `todo` ticket is never drift by virtue of its status alone** (ARC-0456.2).
     Since ARC-0456 an untriaged status means "nobody has looked at this yet" and is what every
     freshly created ticket gets, so the great majority of the corpus is legitimately blank —
     reporting that as a finding would bury every real one. A blank ticket is only a finding under
     the *silently completed* rule below, on the same evidence as any other: its checklist items are
     verifiably done and landed. **A `devdone` ticket whose work is not on `origin/main` is ✅ on
     that evidence alone** (ARC-0684) — that status asserts the developer finished, not that anything
     landed, so unlanded is the expected reading of it and not a gap in the evidence: it is neither
     🔴 (which excludes `devdone`) nor ⚪, and nothing further needs hunting to classify it.
   - 🟡 **Silently completed** — any non-`complete` status (active/blocked/onhold, and since ARC-0456.2 todo/blank too), but checklist items all verified done and landed. The status being blank neither excuses nor implies this — the evidence does. **`devdone` is the one exclusion** (ARC-0536.2): landed work under a not-`complete` status is exactly what that status asserts, so it is never drift on that evidence alone — it says the developer finished and someone else has not.
   - 🔴 **Completed but not landed** — marked `complete`, but backing work is uncommitted/unpushed (or, rarer, you can't actually find the described work at all). **`devdone` never classifies here** (ARC-0684): it asserts the work is finished, not landed, so unlanded `devdone` work is the status doing its job.

     **Check whether it is recurring** (ARC-0788), from the `## Activity Log` step 1 already read: a 🔴 is recurring when that log already holds one or more earlier `/arc-audit` entries — an entry that names `/arc-audit` — containing the class name `completed but not landed`, matched case-insensitively (the class heading above is capitalised, and earlier entries wrap the phrase in bold). Its occurrence count is those entries plus one, and the digest names it with that count (Step 3). No store beyond the ticket's own log is needed — which is why **every 🔴 gets that entry on every run, whether or not anything is confirmed** (Step 4), and it must contain that phrase, whatever else it says, or the next run cannot see it. ARC-0576.3 is the case that motivated this: flagged on 2026-09-05, 09-08 and 09-19, each time as if for the first.
   - 🔵 **Devdone, landed, and unaccepted** — marked `devdone`, and the backing work is verifiably on `origin/main`. Report it under its own icon rather than folding it into 🟡 or 🔴: it is not drift in either direction, it is a decision waiting on the user. Record how long it has been waiting — shown under Step 3's Details, never in the digest, which counts the 🔵 and nothing more — dated from the `devdone` transition itself — the newest event reporting `status: 'devdone'` in the `{date, time, status}` list `parseStatusChangeEvents` (`electron/db/ticketParser.js`) reads out of `## Activity Log`'s automated lines, never the newest Activity Log entry of any kind (ARC-0684). Any later unrelated entry resets that one — including the entries this very command writes for a tag proposal or an audit note — and would report a ticket that has waited weeks as having waited a day. Age is the whole signal here, so it has to come from the one date nothing else moves. **This command never proposes a status flip for these** (Step 4's posture applies with no exception): `complete` is acceptance, and this audit is not the one accepting. The Docket's Ticket Cleanup is the path that advances one, and only on the user's click (ARC-1275).
   - ⚪ **Inconclusive** — can't confidently verify either way (non-code deliverable, ambiguous checklist wording, etc.) — count it for the digest and list it with its reason under Step 3's Details; don't guess.
6. **Only if Missing-summary backfill was selected in Step 0.5:** while you already have the file open from step 1 above, check whether a `## Brief Description` section exists (ARC-0055). If not, flag the id for the missing-summary list below — no extra read pass, this piggybacks on work already happening.
7. **Only if Tag bootstrap pass was selected in Step 0.5:** if this ticket's `tags` field is empty/missing (`tags: []` per `ticketParser.js`), propose 1-5 tags from the title + `## Brief Description`/`## Detailed Description` (already read in step 1). Reuse an existing tag from the current library (see Step 2.5) on either axis below when one genuinely fits; only mint a new ad-hoc tag when nothing does:
   - **area** — subsystem/component (e.g. `docket`, `terminal`, `handoff`, `arc-audit`)
   - **kind-of-work** — what the change actually is (e.g. `ui`, `db-schema`, `mcp-tool`, `directive`)

   Keeping tags roughly split across these two axes is what gives ARC-0109's clustering a
   broad→specific signal without a hand-designed hierarchy. Add the id + proposed tags to the
   tag-proposal list for Step 3 — never write silently, same confirm-before-act posture as the
   other checks. A ticket that already has tags is left untouched (no re-tagging, no "improving"
   existing tags this pass — that's the later hierarchy-formalization work, out of scope here).
8. **Only if Complexity scoring pass was selected in Step 0.5:** skip entirely if this ticket's
   `type` is `epic` — epics never get a numeric complexity value (see `ticketing.md`). Otherwise,
   if `complexity` is empty/missing (`complexity: null` per `ticketParser.js`), read the ticket's
   `## Locked decisions`/`## Acceptance Checklist`/`## Activity Log` (already open from step 1) and
   score it against `ticketing.md`'s rubric — 1 (trivial, single-file) through 8 (cross-cutting
   infrastructure, multi-session). Use the concrete, falsifiable signals that rubric documents where
   they apply (a new DB table/column → 5+; a pure directive/doc-text edit with zero code → 1-2) rather
   than a pure gut call. Add the id + proposed score + a one-sentence justification to the
   complexity-proposal list for Step 3 — never write silently. A ticket that already has a real score
   is left untouched (no re-scoring this pass, even if the ticket's scope grew since it was first
   scored — that's a human judgment call to revisit deliberately, not something to silently overwrite).
9. **Only if Reconcile Chronicon was selected in Step 0.5:** while the file is already open from step
   1, call `parseStatusChangeEvents` (`electron/db/ticketParser.js`) on its content, then
   `findMissingChroniconEntries` (`electron/db/chronicon.js`) with the ticket's `project`/id against
   the resulting event list — it reads only that project's day-files (ARC-0815.2). A non-empty result means real gaps — add the id, title, and the full
   `{date, status, time}` list to the Chronicon-gaps list for Step 3 (ARC-0218 — `time` is the real
   time-of-day when the source Activity Log line has one, `undefined` for an older date-only line).
   A ticket with no automated
   status-change lines at all (never went through `set_status`) has nothing to reconcile; skip it
   silently, not as a finding.

## Step 2.5 — Tag frequency + near-duplicate surfacing

**Only runs if Tag bootstrap pass was selected in Step 0.5**, after Step 2's per-ticket loop
finishes (needs every ticket's tags, existing and newly proposed, to be useful).

Build the current tag library by scanning `tags` across every in-scope ticket file directly
— not `task_tags` (the DB write only happens after the user confirms proposals in Step 4, so it
can't be trusted as current mid-run; the file is always the durable source, per ARC-0110's own
drift-acceptance framing). Tally tag counts (existing + this pass's proposals) and sort by
frequency for Step 3's Details. The digest carries only the near-duplicates proposed for merging,
under `Merge tags:`; the table and the granularity notes below are Details.

Flag likely near-duplicates for the user to consider merging — shared stem/prefix is a reasonable
heuristic (e.g. `ui-polish` vs `ui-tweak`), not an automatic merge; the user decides.

Also flag granularity outliers as advisory notes, not enforced automatically:
- A tag on fewer than ~2 tickets after a couple of passes → possibly too specific (fold into a
  broader neighbor, or rename).
- A tag on more than roughly a third of in-scope tickets → possibly too broad to be a useful
  clustering signal (consider splitting it).

## Step 2.6 — Hierarchy pass (ARC-0389)

**Only runs if the hierarchy pass was selected in Step 0.5**, after Step 2's per-ticket loop
finishes — a pairing needs both ends, so this one can't be done inside that loop.

Build one row per in-scope ticket — `{ project, id, type, parentProject, parentId }`, all five
already read in Step 2 (the parser splits `parent: <project>/<ID>` into the last two, ARC-0392) — then call `findHierarchyViolations`, `findChildlessEpics` and `findDanglingParents` from
`electron/db/hierarchy.js`. That module is the single definition of the three rules; do not
re-derive them here, and do not eyeball pairings by hand — restating a rule in two places is how
the directive and the code drifted apart in the first place.

`findDuplicateTicketIds` (same module) takes something different — `{ project, id, file }` per
**file**, from the filesystem pass, not per ticket from Step 2's rows. That is the point of it: the
DB primary key is `<project>_<ticketId>`, so by the time two same-id tickets have been ingested
only one is left and the collision is no longer observable. Reuse Step 2.8's directory walk if that
sweep is running; otherwise walk the in-scope folders directly. The id comes from the filename with
any legacy status prefix stripped. ARC-0596 removed the hazard's main source — status is a
frontmatter field now, so a transition no longer renames anything and can no longer split one id
across two filenames (`active-ARC-0523.md` and `ARC-0523.md`, the case that motivated this check).
The check stays because the collision is still reachable by another route: a file arriving from an
old branch, a stash or another machine can still carry a prefix, and two files can still claim one
id by any other means.

`findChainOrderConflicts` (same module, ARC-0471) takes a third shape again — `{ project, id,
parentProject, parentId, dependsOn }` per task — because a dependency edge appears in no ticket file at all. It
lives only in `task_deps`, so fetch the rows from the running instance rather than from the
filesystem pass. Each `dependsOn` entry is a qualified `<project>/<ID>` ref (ARC-0729.1), compared
as a pair — never match one to a ticket by its bare id:

```bash
curl -s "http://127.0.0.1:${CONDUIT_LOCAL_API_PORT:-49213}/task-deps"
```

If Conduit is not running the route is unreachable; report that check as ⚪ Inconclusive and carry
on with the rest of the pass rather than skipping the whole hierarchy step.

`findAncestorDependencies` (same module, ARC-0602) takes that same third shape — it needs the
`task_deps` rows for the same reason, so it runs off the same `GET /task-deps` fetch and is
inconclusive on the same terms if Conduit is not running. Pass each row's `parentProject` through
unchanged: a row without one contributes no ancestor, so a row built without the field reports
nothing rather than failing.

All six results are findings, at deliberately different severities:

- 🔴 **Duplicate id** — `findDuplicateTicketIds` (ARC-0531). Two files claim one id; only one can
  survive ingest and which one is not a choice anybody made. Report both paths and stop there —
  renumbering one is a decision about which ticket is the established one, which is the user's.
- 🔴 **Invalid pairing** — `findHierarchyViolations`. A real structural break; an external system
  that enforces hierarchy (Jira) will reject it.
- 🔴 **Dangling parent** — `findDanglingParents` (ARC-0531). A ticket's `parent:` names something
  that does not exist. Usually the only surviving evidence that a parent ticket was destroyed:
  ARC-0516 was overwritten by a concurrent tab and its three subtasks were left pointing at
  nothing, silently. Report it; never "fix" it by clearing the reference, which would erase the
  last trace of the missing ticket.
- 🔴 **Chain order conflict** — `findChainOrderConflicts` (ARC-0471). A subtask chain records its
  order twice, in the ids and in the sibling `task_deps` edges, and the two disagree. Two kinds,
  both reported: a `backwards-edge` (a link depends on one that sorts after it) and an
  `unspliced-insertion` (a `.3a` is in place on the board while the original `.4 → .3` edge still
  skips it — the half-done mid-chain insertion). Report the rewiring the finding names; never
  perform it. Adding or removing a dependency edge is a statement about execution order, which is
  the user's to make.
- 🔴 **Ancestor dependency** — `findAncestorDependencies` (ARC-0602). A ticket depends on its
  own parent, or on something further up its `parent_id` chain. A parent carrying subtasks is a
  container, and a container's completion is already downstream of its children — `statusCascade`
  and `archiveInvariant` both refuse a parent that completes while a child is still open — so the
  edge asserts the inverse of a relationship the code enforces the other way, and
  `dependencyStatus.js` reports the wrong ticket as blocking. All three write paths refuse a new one since
  ARC-0602 — `POST /task-dependency`, the Docket's `db:taskSetDeps`, and the rewrite
  `POST /task-dependencies/move` performs, which is the one that can produce such an edge out
  of edges that were all fine going in; this reports the ones already recorded. Report it and stop there: the fix is to
  clear the edge in the Docket's dependency editor, and removing an edge is a statement about
  execution order, which is the user's to make.
- 🟡 **Epic with no valid children** — `findChildlessEpics`. A type-choice smell, not a break. A
  ticket can legitimately appear in both lists (ARC-0208 breaks two rules at once); report it in
  both rather than deduplicating, since the two findings have different fixes.

Every one of these reaches the digest as a count per kind; the ids, paths, validator messages and
named rewirings are Step 3's Details. None is named by id in the digest — nothing here is
confirmable (Step 4).

## Step 2.7 — Boot-cost deviation check (ARC-0490)

**Runs on every pass, unconditionally — interactive and unattended alike.**
It is not offered in Step 0.5 and there is no way to deselect it. That is
deliberate, and it is the reason this pass exists at all: a deviation that
only surfaces when someone remembers to tick a box is not an automated check.
(Step 0.5's `multiSelect` is also already at the picker's four-option cap; a
sixth entry would have forced a fourth question for a check nobody would
sensibly decline.) It needs nothing from Step 2's per-ticket loop — it reads
Claude Code's session transcripts, not tickets — so it can run whether or not
any other check was selected.

Call `runBootCostCheck` from `electron/bootCost.js`. That module is the single
definition of the measurement, the cohorts, the thresholds and the
attribution; do not re-derive any of it here, and do not read transcripts by
hand. From a session, the supported way to invoke it is the thin CLI wrapper
over those same exports:

```
node scripts/boot-cost.mjs --write          # the audit pass: 30-day window, persists the run
node scripts/boot-cost.mjs --all --by-version   # the whole corpus, for reproducing a historical band
```

What it does, in one sentence each — the reasoning behind every one of these
lives in `bootCost.js`'s own header and is not repeated here:

- **Measures.** Per transcript in a 30-day window, the first non-sidechain
  assistant message's `input_tokens + cache_creation_input_tokens +
  cache_read_input_tokens` — the boot prompt total, the method ARC-0488
  established and reproduced twice.
- **Partitions.** By first-user-message cohort — `primed-as`, `command`,
  `resume`, `scheduled`, `plain` — plus an `other` bin that is counted and
  never compared. Comparing across cohorts produces phantom deviations, which
  is why a transcript the classifier doesn't positively recognize goes to
  `other` rather than into the nearest-looking cohort.
- **Compares** each cohort's current reading against a **stored** baseline in
  `arc_system/data/measurements/boot.json` — never against a figure recomputed
  from the window being compared, which could only ever agree with itself and
  would let a slow drift become the new normal. Both gates must hold before
  anything is reported: a delta of at least ~500 tokens *and* a minimum sample
  count on both sides.
- **Attributes** a deviation as **harness-side** (the CLI version changed at
  the boundary — not ours to act on), **Conduit-side** (the version held and a
  resident surface's byte size moved), or **unexplained** (neither).
- **Records** the Conduit-owned resident surfaces itemized per file, never as
  a single total: the active guidance vectors resolved from
  `settings.guidanceVector`, the assembled arc-init hook payload, the repo and
  global `CLAUDE.md`, `MEMORY.md`, and the skills listing's Conduit-owned share
  in two surfaces — `skills:conduit` (wrappers carrying the `conduit: true`
  ownership marker) and `skills:repo` (this repo's own `.claude/skills`). Byte
  sizes are for attribution — "it grew *here*".
- **Holds a surface out of the anchor's numerator** when it was first measured
  after the stored `bytesPerToken` was calibrated — both skills surfaces are,
  today. Such a row is itemized, diffed and attributable like any other, and is
  marked in the report, but is excluded from the sum Conduit's token share is
  divided out of: the anchor is a ratio fitted to a particular numerator, so
  admitting bytes it never saw would restate the decomposition on arithmetic no
  spot check backs. The hold comes off only when `/arc-baseline` re-derives the
  anchor with that surface inside it.
- **Derives Conduit's own token share from its surface bytes** (ARC-0499), and
  the harness as the remainder. A Conduit transcript's boot total cannot be
  decomposed on its own — every session preloads arc-init, so no reading in this
  corpus contains a harness-only figure — so one half has to come from outside
  the corpus. That half is a stored **bytes-per-token anchor** — read it from
  `arc_system/data/measurements/boot.json` → `bytesPerToken.current.value`,
  never from `BYTES_PER_TOKEN_SEED`, the superseded seed in `electron/bootCost.js`
  — set by `/arc-baseline`'s spot checks: Conduit's share is `conduitBytes / bytesPerToken`,
  recomputed every run from the surfaces measured that run, and the harness is
  `bootTotal - conduitTokens`, **derived rather than measured**. The boot total
  is the reference cohort's median on its modal CLI version — never a stored
  baseline, which may span several versions and would make the subtraction
  meaningless.

  Its numerator omits the MCP tool schemas, the skills listing and the
  deferred-tool names — real Conduit cost the byte count cannot see, which the
  ratio absorbs, so its value need not match markdown's own density. It may
  only ever be changed from a fresh spot check; hand-setting it in either
  direction would silently move tokens between Conduit's column and the
  harness's.
- **Advances** the stored baseline only on a harness-attributed deviation,
  recording old value, new value and the version pair. A Conduit-side one
  never advances it — that is a regression to go and fix, and absorbing it is
  the exact failure this check exists to prevent. An unexplained one never
  advances it either and re-reports every run until a human resolves it.

- **Records the derived harness figure** each run, recomputed in full rather
  than nudged by attributed deltas — there is no floor being maintained any
  more, so there is nothing to go wrong the way an incrementally maintained one
  could. The harness-only gate still governs what may move the *context meter*,
  and is now asserted directly in the shift applier rather than inherited from
  where the number came from: a Conduit-side or unexplained deviation never
  shifts a threshold.

- **Raises a spot check** when the derived remainder moves by 2,500 tokens or
  more with the CLI version unchanged, or when a deviation comes back
  `unexplained`. Both are the signature of an anchor gone stale — something
  Conduit loads that moves no bytes (an added MCP server, a widened skills
  listing) now costing tokens the ratio does not account for, with the whole
  increase sitting in the harness remainder pretending to be the harness's.
  Reported only; nothing re-calibrates itself.
- **Derives a diagnostic ratio**, `conduitBytes / conduitTokens`, and stores it
  per run. Nothing reads it to produce a displayed figure.

**What the ratio measures, and what it does not.** It is a **proxy over a
knowingly incomplete denominator**, not a property of markdown. Any gap between
it and the bytes/token one would eyeball for prose is neither noise nor an
error: a Conduit session also loads the Conduit MCP server's tool
schemas, the skills listing and the deferred-tool names, none of which appear
in any surface's byte count and none of which a vanilla launch pays. The
derived share therefore contains real Conduit-attributable cost the denominator
cannot see. The consequence is the part worth remembering: **the figure is
meaningful only against its own history.** Its job is to detect that the
maintained floor has gone wrong — a ratio that moves without a surface edit
explaining it means attribution has been feeding the floor badly. Anyone
"correcting" it toward a plausible-looking figure, by padding the denominator or
by nudging the floor until the ratio looks right, destroys the only thing it is
for. Its absolute value carries no claim; only its movement does.

Drift is reported at **15%** away from the ratio recorded at seed time. The
remedy is re-measuring the seed with `/arc-baseline` — a follow-up ticket, not
built here — and the check never adjusts the floor itself.

**Stale reference baselines.** The check also reports any cohort whose stored
baseline was established across more than one CLI version — an artifact of the
store being seeded once from a cold start, where the first window spanned the
whole corpus. No single-version reading will ever match such a baseline, so
left alone it is a permanent false deviation. Report it and name re-establishing
it as the remedy; **never re-establish it automatically**, which would be a
baseline advance outside the harness-attributed gate, the one thing that gate
exists to prevent.

**Report-only, in both modes.** This check never edits a resident surface,
never proposes an edit to one, and has no Step 4 branch — see Step 4.

What it reports reaches the digest as the boot-cost headline and share split,
plus a line for each item above that calls for action — the ratio's drift, a
stale baseline, a raised spot check, a Conduit-side deviation, an applied
shift. Everything else is Step 3's Details.

### Why this pass and not a `SessionStart` hook

The alternative was a hook that measures and warns inline, and it was weighed
rather than dismissed: it is the only shape that could plausibly catch a
regression at the moment it lands rather than at the next audit. It was
rejected because it is **not actually earlier**. The measurement reads
*completed* transcripts, so a hook firing at `SessionStart` measures the
previous session anyway — it buys no immediacy at all, while adding work to
the very boot path it exists to measure, and it would need its own report
surface instead of inheriting Step 3's report-don't-act posture. An
`arc-audit` pass is a smaller surface that already has both.

## Step 2.8 — Broken-ticket sweep (ARC-0481.3)

**Only runs if Broken-ticket recovery was selected in Step 0.5.** Independent of Step 2's per-ticket
loop, and deliberately so: the files this finds are the ones that loop cannot read, so waiting on it
would mean waiting on a read that by definition returns nothing.

Call `findBrokenTickets` from `electron/db/brokenTickets.js`, passing the whole tasks tree —
`cross-repo/` included, per the override in Step 0. That module is the single definition of what
"broken" means here; do not re-derive it, and in particular **do not write your own scan for
`**Field:**` lines.** It shares `extractLegacyHeaderBlock` and `liftHeaderToFrontmatter` with
`ticketParser.js`'s own detector and with the one-shot migration, which is what keeps all three
agreeing about where a header ends and what a lift produces.

**The scan is header-scoped, and that is the single most important property of this check.** 83 of
the store's ticket files carry field-shaped bold runs in their *bodies* — ARC-0481 itself carries 14,
because its prose is about this format — so an unscoped scan reports every one of them and the signal
is worthless on its first run. The shared function is what enforces that; a hand-rolled grep here
would not.

**This is a filesystem sweep. Never query the database for broken tickets.** The reason is
definitional rather than a matter of preference: a ticket is broken *because* the parser skipped it,
so it was never seeded and has no `tasks` row. A DB query returns nothing by construction, and the
only place a broken ticket exists is on disk.

Two lists come back, and they are not equally actionable:

- 🟡 **Recoverable** — `recoverable`. The retired format, header intact. Every field is
  recoverable and the repair is mechanically the same lift the migration performed.
- 🔴 **Unrecoverable** — `unrecoverable`. Malformed or truncated: an unterminated fence, a
  crash-truncated file, a hand edit that removed a delimiter. Each carries `recovered` (what could
  be read) and `unreadable` (what could not). **These are never repaired by this command**, in
  unattended mode included — see Step 4.

Files the sweep classifies as neither are not findings and are not reported per-file: the tasks tree
legitimately holds 17 non-ticket `.md` files (16 `plan-<id>.md` design docs and the Notions
`entries.md`), and three of the design docs discuss these very field names in their prose. Report the
count from `counts`, not the names, and only under Step 3's Details.

In the digest, recoverable files are named by path under `Recover:` (each is confirmable) and
unrecoverable ones by path under `Unrecoverable:`; what each lift would write, and what could and could
not be read, is Details.

## Step 2.9 — Duplicate sweep (ARC-0535)

**Only runs if Duplicate sweep was selected in Step 0.5.** This is the retrospective form of the
prior-art check that `create_ticket` runs at filing time — the same match, run over the whole docket
instead of one draft, for the duplicates that were already filed before the check existed.

The check exists because ARC-0518's audit found one defect filed four separate times (ARC-0468,
ARC-0477, ARC-0507, ARC-0510) and only found them by walking the docket in id order. That audit then
filed ARC-0527, itself a duplicate of ARC-0505, which is the reason this is a mechanical pass and not
a matter of reading carefully.

**Use the implementation's own definition of a match; do not re-derive it here.** Read
`electron/db/priorArt.js` — since ARC-0631.1 that module is the prior-art check, and it is
authoritative. Since ARC-1287 it is one rule: two titles share at least `MIN_SHARED_WORDS` significant
words at a Jaccard index of at least `JACCARD_THRESHOLD`, with the stopword list and plural folding
the module defines. Shared files, tags and briefs no longer make a match.

The module answers "one draft against the open corpus" and there is no tool for the
corpus-against-itself form this step needs, so the sweep below is derived from it rather than called.
The properties that matter, restated only so a wrong shortcut is recognizable:

- Both sides of every comparison are **the title only**, through `titleOverlap` and
  `isHighConfidence`.
- The corpus here is every ticket in scope including `complete` ones, unlike the filing-time check,
  which reads open tickets only. A closed ticket is exactly what a redundant open one should be
  reconciled against.

Where the filing-time check compares one draft against the corpus, this compares the corpus against
itself: compute `significantWords` over every in-scope title once, then test each pair with
`isHighConfidence(titleOverlap(a, b))`. Report **clusters**, not pairs — the four-way ARC-0468 group is one finding, not
six.

Every cluster is 🟡 and every cluster is report-only. This command never merges, closes, re-parents
or edits a ticket on the strength of this pass; the verdicts the filing-time check uses
(`duplicate of` / `related to` / `distinct from`, and at filing `supersedes`) are the user's to
assign, and `distinct` is a
common and correct answer — ARC-0487 sat in the ARC-0468 cluster under the retired artifact pass and is a
genuinely separate defect.

The digest carries the cluster count only; the clusters themselves are Step 3's Details. None is
named by id in the digest, since none is confirmable.

## Step 3 — Digest, then details on request

A run prints a **digest**: a short read of what matters, and nothing else (ARC-0788). The long form —
per-ticket lists, reasons, age buckets, the full boot-cost breakdown — is kept under `### Details (on
request)` below and printed only when asked for, the same way `ticketing-analyzing.md` keeps a
breakdown behind a request. A report nobody reads to the end reports nothing; the digest is what a
person reads, and the detail is there when one of its lines needs looking into.

Only checks actually selected in Step 0.5 contribute to either form — a run that skipped status-drift
reconciliation has nothing to count there. The one exception is boot cost, which appears on every
pass because Step 2.7 runs on every pass.

### The digest

Printed in this order, and nothing between or around it:

1. **Verdict line.** One sentence judging the run — `Consistent.` when no check found anything,
   `Drift found.` when any 🔴 was found by any check, `Mostly consistent.` for everything between —
   followed on the same line by the most important count. A corpus-level sweep that ran and found
   nothing (hierarchy, broken tickets, duplicates) is folded into this line — e.g. `Hierarchy and
   duplicates clean.` — rather than getting a "none found" line of its own.
2. **Counts per class**, as plain sentences — `26 devdone tickets await acceptance.` — two short ones
   may share a line. No ticket lists, no reasons, no 🔵 age buckets, no ⚪ reasons. A class with
   nothing in it prints nothing. ✅ is never counted here; it is the absence of every other line.
3. **Named ids — the only ids the digest prints.** Three kinds, and no others:
   - every item Step 4 can confirm, grouped under a label naming the action, one per line indented
     two spaces: `Propose status:` (`ARC-0712 → complete`), `Propose summary:` (bare id),
     `Propose tags:` (`ARC-0640 → docket, ui`), `Merge tags:` (`ui-tweak → ui-polish`),
     `Propose complexity:` (`ARC-0781 → 5`), `Backfill Chronicon:` (id and gap count), `Recover:`
     (the broken file's path — it has no id);
   - every 🔴, one per line under `Not landed:`. It is never something to confirm: Step 4 has
     already logged it, and its status is not changed. A **recurring** 🔴 (Step 2, step 5) carries
     its occurrence count — `ARC-0576.3 (3rd audit)`. A first-time 🔴 is the bare id;
   - every unrecoverable broken ticket, by path, under `Unrecoverable:`. It is named so a person can
     go look at it, never as something to confirm (see Details).
4. **Boot cost.** `Boot <now> vs <baseline> (<±delta> <attribution>).` for the reference cohort, then
   Conduit's share and Claude Code's share on one or two lines: `Of <total>: Conduit ~<n>k` /
   `Claude Code ~<n>k`. Another cohort gets a `Boot` line of its own only when it deviated. The
   remaining boot-cost lines appear **only when one of them calls for action**: the ratio has drifted
   past 15%, a cohort's baseline spans more than one CLI version, a spot check was raised, a deviation
   is Conduit-side (its per-surface byte movement is the finding, so it prints), or a harness shift
   was applied. **An applied shift always keeps its one line** — it is invisible in the meter by
   design, so this is the only place it shows (see Details).

The shape, adapted from the 2026-09-19 unattended run that prompted this. It is shown after Step 4,
so its actions read past-tense; before Step 4 the same group reads `Propose complexity:`.

```
Drift found. 1 complete ticket is not landed.
9 tickets are inconclusive. 26 devdone tickets await acceptance.
Set complexity:
  ARC-0781 → 5
  ARC-0782 → 1
  ARC-0785 → 5
Not landed:
  ARC-0576.3 (3rd audit)
Boot 57,045 vs 55,934 (+1,111 Conduit files).
  Of 57,187: Conduit ~11.5k
  Claude Code ~45.7k
```

### The confirm picker

When the digest names anything Step 4 can confirm, it ends by asking which to act on — one
`AskUserQuestion` (Vector 17), `Act on which findings?`, with these options:

- `Apply all` — every confirmable item. Neither 🔵 (ARC-0684) nor 🔴 is ever proposed, so neither
  is included
- `Choose which` — a follow-up `multiSelect` per action group, each list confirmable independently;
  acting on one never requires acting on another. A question holds at most four options, so a
  group of more than four items is split across consecutive questions of up to four items each,
  in digest order. One call holds up to four questions, and further calls follow as needed
- `Apply none`
- `See details` — prints `### Details (on request)` in full, then raises this same question again,
  the way `ticketing-analyzing.md`'s `See breakdown` does

Four authored options, at the picker's cap (ARC-0251) — the harness's own free-text row is not passed.
A fifth needs a question of its own. Nothing is pre-selected or marked recommended.

**A run with nothing to confirm raises no picker.** Its digest ends with the line `Details on
request.`, and a typed request for them prints Details in full.

**Skip the question entirely in unattended mode** (see "Unattended mode" above) — apply every finding
instead, **except the 🔵 ones** (ARC-0684), which this command never applies in either mode: acceptance
is the user's, and an unattended run has nobody present to give it. The Docket's Ticket Cleanup is the path
that advances a 🔵, and only on the user's own click (ARC-1275). The 🔴 are not applied either; each
receives only its log entry (Step 4). Unattended mode therefore runs Step 4
before printing anything, then prints the digest once. It is the same digest, its action groups
written past-tense since everything was applied, and it ends with `Details on request.` It replaces
Step 4's post-apply summary rather than preceding it. Details are not written to a file; they are
requested in the scheduled tab while it stays open.

### Details (on request)

Printed only through the picker's `See details` row or a typed request — never by default. Each
check's long form lives here and nowhere else in this file; where a Step 2 check says what it
records, this is where that record is shown.

If Status-drift reconciliation ran: present findings grouped by classification (🟡 then 🔴 then 🔵 then ⚪), one line per ticket: id, title, one-sentence reason. Skip the ✅ pile beyond its count. A recurring 🔴 carries its occurrence count and the dates of the earlier audits that flagged it. The 🔵 group carries how long each has been waiting, and is presented as work awaiting the user's acceptance rather than as drift to reconcile.

If Missing-summary backfill ran: present the missing-summary list separately (its own small section, not mixed into the classification above) — just the ids and titles, no reasoning needed since "no `## Brief Description` section" is binary, not a judgment call.

If Tag bootstrap pass ran: present the tag-proposal list separately (its own small section) — id, title, proposed tags. Under it, show the tag-frequency table from Step 2.5 (sorted by count) with near-duplicate and granularity-outlier flags called out inline. Proposals and frequency/merge suggestions can be confirmed independently — accepting a proposed tag for one ticket doesn't require also accepting a suggested merge.

If Complexity scoring pass ran: present the complexity-proposal list separately (its own small section) — id, title, proposed score, one-sentence justification. Confirmable independently of every other list.

If Reconcile Chronicon ran: present the Chronicon-gaps list separately (its own small section) — id, title, and the missing `{date, status}` pairs for that ticket (`time`, when present, is plumbing for Step 4, not worth showing in the report itself). Confirmable independently of every other list; unlike every other check here, confirming this one never touches the ticket file itself, only Chronicon's day files.

If the hierarchy pass ran: present its lists separately (its own section, the 🔴 findings
first — pairings, then chain-order conflicts — then the 🟡 Epics) — for a pairing: child id, its type, the parent id and type, and which
rule it breaks, quoting the `message` the validator returned rather than paraphrasing it; for an
Epic: id, title, and whether it has no children at all or only invalid ones. If both lists are
empty, the digest's verdict line already says so — "no violations" is the useful result of a sweep
whose whole purpose was to look, and it is stated there rather than here.

If Broken-ticket recovery ran: present its two lists separately (its own section, the 🟡
recoverable first, then the 🔴 unrecoverable), and show the **file path** rather than an id — a
broken ticket has no `tasks` row, so there is no id to look it up by and the path is the only handle
that exists. For a recoverable one: the path and the fields the lift would write. For an
unrecoverable one: the path, the refusal reason quoted as the module returned it rather than
paraphrased, and both halves of what it found — what could be read and what could not. Close the
section with the non-ticket count as one line. If both lists are empty, the digest's verdict line
already says so — "no broken tickets" is the useful result of a sweep whose whole purpose was to
look, and after ARC-0481.2's migration it is the expected one.

If the Duplicate sweep ran: present its clusters in their own section, one block per cluster, largest
first. Per cluster: the shared title words that bound it together, then one
line per member — id, status, title. Members are listed in id order so the earliest filing,
which is usually the one to keep, reads first. Do not pre-assign a verdict to any member. If no
cluster was found, the digest's verdict line already says so — same reasoning as the two sweeps
above.

**Never present an unrecoverable finding as something to confirm.** It is named in the digest so a person
can go look at the file; it is not an item on the Step 4 menu. A confidently wrong repair is worse
than an honest refusal — it produces a ticket that looks correct and is not.

The boot-cost breakdown (Step 2.7) — its own small section, and never folded
into any classification above. The digest carries its headline every pass; this
is the full form behind it. Per cohort:
the current reading with its sample count and observed CLI version, the stored
baseline it was compared against, and the delta. For a cohort that deviated,
lead with the attribution (harness-side / Conduit-side / unexplained) and,
for a Conduit-side one, the itemized per-surface byte movement that produced
it — that itemization is the finding, not a supporting detail. State the
`other` count in one line even when nothing deviated: a growing `other` bucket
means the cohort classifier needs a case added.

Then, in the same section, three figures that are always shown here because they
are always derived (the digest carries only the share split):

- **The harness floor** — the seed with its date and CLI version, and the
  maintained value with how many deltas have been applied to it. This is the
  figure ARC-0490.1 renders beside its Settings checkbox.
- **Conduit's share** — the reference cohort's boot total, the floor, and the
  subtraction between them, with the resident bytes it spans. When it could not
  be derived, print the stored reason rather than a figure; there is no
  fallback estimate and there should not be one.
- **The ratio**, labelled as a drift diagnostic and never as a source, with the
  caveat about its incomplete denominator stated alongside it rather than left
  to be inferred. If it has drifted past the threshold, say so, say which
  direction, and name `/arc-baseline` as the remedy.

If any cohort's baseline spans more than one CLI version, list those cohorts
with their version range and say plainly that they need re-establishing
deliberately and that this check will not do it. If every cohort is steady, say
so in one line rather than skipping the section — a boot cost that has not
moved is the useful result of a check whose whole purpose is to watch it.
Nothing here is ever offered for confirmation; see Step 4.

One line of that section reports the harness pre-load shift (ARC-0490.1),
always, and it reports what **already happened** rather than something to
confirm — `runBootCostCheck` returns it as `shift`. On an applied calibration
or shift: which of the two it was, the delta, the quantized amount actually
applied, and the four before/after values. On a run that applied nothing: the
reason, in the applier's own terms — the deviation was Conduit-side or
unexplained (so the harness-only gate held), the accumulated delta is still
below the 5,000-token floor, or "Auto-adjust for harness pre-load" is switched
off. An applied shift is invisible in the meter by design, which makes an
unreported write the one genuinely bad outcome; say it every time. An applied
one is also the digest's own line (see its item 4); a run that applied nothing
shows its reason here only.

## Step 4 — Apply only what's confirmed

Only the branches below matching checks that actually ran apply — nothing to act on for a check
that was skipped in Step 0.5. In unattended mode "confirmed" means every finding from every check
that ran (see "Unattended mode" above) — there's no separate confirm step to wait for. **🔵 and 🔴
findings are the two exclusions** (ARC-0684, ARC-0788): nothing ever confirms them, unattended mode
included, so the status-drift branch below applies to them unchanged rather than treating an absent
human as assent.

For each status-drift ticket the user confirms, call the `mcp__conduit__set_status` tool with `project`, `id`, and the new `status`. **🔵 findings are never in that set** (ARC-0684) — they are reported and nothing more; if the user decides to accept one, they say so and the flip to `complete` is theirs, not something this step proposes. Then write a real Activity Log entry describing what the audit found and why the status changed. The tool's own auto-appended line is not a substitute for this, same as `CLAUDE.md` already says.

**🔴 findings are never in that set either** (ARC-0788). Every 🔴 gets exactly one Activity Log entry per run, in both modes, written as the digest prints and before the confirm picker, so `Apply none` cannot skip it. The entry names `/arc-audit`, contains the phrase `completed but not landed`, and states the evidence and the remedy, which is usually a merge. That phrase is the marker Step 2's recurrence check reads on the next run. **The entry changes no status.** Landing the branch, re-opening the ticket, or moving it to `devdone` belongs to the user, and is applied only when they ask for it, as an instruction they gave. It is never this command acting on its own finding. The 2026-09-08 unattended pass flipped ARC-0576.3 `complete` → `devdone` without anyone choosing it, and a person later reversed that from the Docket. This is the only ticket write this command makes without confirmation. It records the finding and does not act on it.

For each missing-summary ticket the user confirms, generate a brief description of up to ~100 words from that ticket's own `## Detailed Description` (already read in Step 2) and write it with `mcp__conduit__update_ticket` (`project`, `id`, `mode: 'section'`, `section: 'brief-description'`, `body`), following `ticketing.md`'s format. The emitter places the section in its canonical position, ahead of `## Detailed Description`. Do not insert it into the ticket file by hand, which reaches no store and is overwritten on the next sync (ARC-1050). Write a real Activity Log entry with the same tool (`mode: 'log-entry'`, `text`) noting the brief description was audit-generated, not authored alongside the original description — a useful distinction if it ever needs revisiting for accuracy.

For each tag-proposal or merge the user confirms: call the `mcp__conduit__set_tags` tool with `project`, `id`, and the resulting full tag list (ARC-0110). That call is the whole write: it updates `task_tags`, and the ticket file's `tags` field is re-emitted from the store on the next sync. Do not edit the file's `tags` field by hand. Ticket files are emitted from the store and never read back, so a hand edit reaches no store and is overwritten on the next sync (ARC-1050). A confirmed merge (tag A → B across every affected ticket) is applied the same way, one `set_tags` call per ticket that carried the old tag. Write a real Activity Log entry per ticket with `mcp__conduit__update_ticket` (`mode: 'log-entry'`, `text`) noting the tag was audit-proposed (or audit-merged), same distinction-for-later-review purpose as the summary note above.

For each complexity-proposal the user confirms: call the `mcp__conduit__set_field` tool with `project`, `id`, `field: 'complexity'`, and `value` set to the confirmed score as an integer (one of 1, 2, 3, 5, 8). The tool refuses any other value, and it refuses any value on a `type: epic`, which this check never scores anyway. It writes the `tasks` row, and the ticket file's `complexity` header is re-emitted from it on the next sync. Do not edit the header by hand, for the same reason as `tags` above (ARC-1050). Write a real Activity Log entry with `mcp__conduit__update_ticket` (`mode: 'log-entry'`, `text`) noting the score was audit-proposed, same distinction-for-later-review purpose as the summary/tag notes above.

Duplicate-sweep findings (ARC-0535) have **no apply branch**, unattended mode included. Reconciling a
duplicate means closing a ticket, folding its content into another, or recording a dependency —
each of which discards or rewrites something a person wrote, on a cluster whose members may all turn
out to be distinct. Report the clusters and stop. If the user picks a reconciliation after reading
the report, apply that one through the normal mechanism (`mcp__conduit__set_status` for a close,
`mcp__conduit__add_task_dependency` for a relation, a real Activity Log entry either way), as an
instruction they gave — never as this command acting on its own findings.

Hierarchy findings (ARC-0389) are one of the categories with **no apply branch at all** (the
duplicate sweep above and the boot-cost check below are the others), in unattended mode included. Fixing one means either re-typing a ticket or re-parenting it — both rewrite a
decision the user made, on a ticket whose type may well still be the right one with the *parent*
being wrong. Report them and stop. If the user asks for a specific fix after seeing the report,
apply that one as an instruction they gave — never as this command acting on its own findings.
No Conduit MCP tool writes `type` or `parent` (`set_field` takes neither), and a hand edit of
those header fields reaches no store and is overwritten on the next sync (ARC-1050). Say so
plainly rather than editing the file, and leave the re-type or re-parent to the user; record that
the finding was reported with a real Activity Log entry (`mcp__conduit__update_ticket`,
`mode: 'log-entry'`, `text`).

Boot-cost findings (ARC-0490) are another category with **no apply branch
at all**, unattended mode included. There is nothing here this command could
apply: the only actions a deviation implies are shrinking a resident surface
(a judgment call about content that governs agent behavior, never an automatic
edit) or moving the context meter's thresholds, and this check does neither.
The one file it writes is its own record, and it writes that as part of
measuring, not as an act on a finding.

> **One of two documented exceptions to this command's report-then-apply
> invariant** (the other is the 🔴 log entry above, which writes no status). ARC-0490.1's harness-pre-load applier — the piece that shifts
> the context meter's thresholds once an eligible harness-attributed step has
> accumulated — writes **immediately**, at measurement time, rather than being
> surfaced as a Step 3 finding and applied here after confirmation. That is
> deliberate and is recorded here so it is not mistaken for a bug or
> "corrected" later into this flow: the thing it adjusts is a display
> threshold that should track a harness figure the user did not choose and
> cannot influence, its trigger is already gated on a stored measurement plus
> an explicit Settings checkbox ("Auto-adjust for harness pre-load"), and
> routing it through a nightly unattended confirm step would mean the meter
> silently mis-reads until someone happened to run an interactive audit. It
> is scoped to exactly that one setting; nothing else in ARC-0490's family
> writes outside Step 4, and this exception does not generalize to any other
> check here.

For each **recoverable** broken ticket the user confirms, call `recoverBrokenTicket` (`filePath`) from
`electron/db/brokenTickets.js` — one call per file, never a hand-rolled rewrite. It performs the lift,
writes the file, and appends the Activity Log entry naming what was recovered and any duplicate field
line dropped, so a partial recovery is never recorded as a clean one. That entry is not optional
decoration and is not to be suppressed: this is the most destructive thing this command does — a
wholesale rewrite of a ticket file — and a silent repair is exactly the kind of edit that later reads
as a mystery. The function refuses anything it did not itself classify recoverable, so a mis-routed
confirmation cannot rewrite a truncated file; treat a returned `error` as a finding to report, not a
condition to work around.

**Unrecoverable broken tickets have no apply branch at all**, unattended mode included — the fourth
such category here, alongside the hierarchy, duplicate-sweep and boot-cost checks. Recovery there would be a guess:
fields may be partly present or absent entirely, and this command has nothing to reconstruct them
from. Report them and stop. If the user repairs one by hand afterwards and asks for a specific fix,
apply that as an instruction they gave — never as this command acting on its own findings.

**This check is not one the scheduled run performs.** The scheduled prompt names status-drift
reconciliation, missing-summary backfill and complexity scoring; this is not among them and should not
be added without a deliberate decision, because unattended mode's whole premise is applying findings
with nobody present, and the finding here is a file rewrite. Its confirm-first posture is the point of
the check, not an inconvenience to route around.

For each ticket the user confirms from the Chronicon-gaps list, call `backfillChroniconEntry` (`electron/db/chronicon.js`) once per missing `{date, status, time}` entry, passing `time` through as its fifth argument — each write is best-effort, same posture as the live path, and already self-documents via its `(backfilled by arc-audit)` suffix. ARC-0218 — pass the real `time` when the entry has one; only a genuinely time-less (older, date-only) source line falls back to the `--:--` placeholder. No ticket-file edit and no Activity Log entry on the ticket side — the record being fixed lives entirely in Chronicon's own day files, not the ticket — the ticket's own project day-file for that date (`chronicon/<project>/<year>/<month>/<day>.md`, ARC-0815.2).

**Then, interactively, print what was done, tersely** (ARC-0788). List only the items actually
applied, under the digest's action-group labels in the past tense, one line per item with its id and
no rationale: `Set complexity:` then `  ARC-0781 → 5`, and `Backfilled Chronicon: 3 tickets.` A
declined item gets no line. The rationale belongs in each ticket's Activity Log entry above, which is
unchanged, and not in the turn. The digest's verdict, counts, `Not landed:` and boot-cost lines are
not repeated. An unattended run prints no summary here; its digest already reads past-tense (see
"Unattended mode" above).

---

# Review mode — `arc-audit review:<target>` (ARC-0545)

**Reached only from Step 0a, and self-contained.** Nothing above this line runs on this path and
nothing below it returns there. This mode audits a *codebase* for health — dead code, bloat, verbose
comments, unused variables and imports, duplication — and emits a staged remediation plan. It is the
source-code counterpart to the ticket-record checks above, deliberately kept in the same command and
deliberately never blended with them.

**Report-only, absolutely.** No code is changed, no fix is applied, no lint autofix is run, nothing
is staged or committed, and **no ticket is filed on this command's own initiative.** The plan
document is the entire deliverable of the pass, and the user decides what becomes work. This is not a
posture that softens under an argument or under unattended invocation: an audit that files its own
findings turns a survey into a backlog nobody agreed to. There is no equivalent of Step 4 in this
mode, and none is to be added without a ticket that argues for it.

**One offer is made, and only one.** Stage F ends by asking whether to build tickets from the plan
(ARC-0545). That is not a softening of the line above — it is where the line is drawn. The command
never decides its findings deserve a backlog; it presents them, asks once, and writes tickets only
because a person said yes. Everything else in this mode remains unaskable: no offer to apply a fix,
no offer to do a stage, no offer to change the reviewed repo in any way.

**Why it is staged.** A whole repository does not fit one context zone. The pass is therefore
structured as discrete stages, each sized to run alone, each writing its findings to disk *before*
the next begins — so no stage depends on holding a previous stage's source in view, and an
interrupted run leaves everything completed so far on disk rather than nothing. The stages the plan
itself proposes are sized on the same principle: a person picking one up is never asked to hold the
whole repo in view.

## Stage 0 — Resolve the target

The argument is `review:<target>`, and `<target>` takes three forms. Try them in this order; the
first that resolves wins.

1. **An absolute path** — anything beginning with a drive letter (`D:\...`, `C:/...`) or `/`. Used
   directly, no lookup. This is the form for a repo outside `devRoot`.
2. **`owner/repo`** — contains exactly one `/` and neither half is empty. Match the `repo` half
   against the enumeration below.
3. **A bare folder name** — `conduit`. Match against the same enumeration. This is the form the
   ticket format's own `repository:` field uses, and it resolves the same way.

For forms 2 and 3, call `mcp__conduit__get_branch_cleanup_report` with `listRepos: true`. That
returns the git repos under `devRoot` with their paths — the same enumeration the primed-tab repo
picker uses — so this command never derives `devRoot` itself and never hardcodes one. Match
case-insensitively on the folder name. **Do not guess on an ambiguous match**: if more than one
repo's folder name matches, list the candidates with their paths and stop.

Then validate, whatever the form got you here:

```bash
git -C "<resolved-path>" rev-parse --show-toplevel
```

- **Not a git repo, or the path does not exist** — print `🔴 review:<target> — <resolved-path> is
  not a git repository` and **stop the run**. Do not fall back to the current repo, do not offer a
  picker, do not proceed with a partial analysis. Same validation posture as `/arc-cleanup`'s
  `repoPath`: the target is confirmed real, and the command says so plainly when it is not.
- **Nothing matched any form** — print `🔴 review:<target> — no repo under devRoot matches, and it
  is not an absolute path` and stop.
- **Resolved** — `git rev-parse --show-toplevel`'s output is `<repoRoot>` for the rest of this mode.
  Naming a worktree is fine and resolves to that worktree's own root; a review reads source, so
  unlike a teardown it has no reason to redirect to the owning checkout.

`<project>` for the output path resolves per `arc-init.md`'s "Project" rule, run against `<repoRoot>` — a named worktree
files under its owning repo, not under the worktree folder.

## Stage 0 (continued) — Inventory and partition

Still one stage, because it is one cheap read and the partition is what every later stage depends on.

**Enumerate tracked files only:**

```bash
git -C "<repoRoot>" ls-files
```

`git ls-files` rather than a filesystem walk: it already honours the repo's own `.gitignore`, so
`node_modules/`, build output and local working state never enter the inventory, and an untracked
scratch file is never reported as dead code. Get sizes alongside it, and exclude by extension
anything that is not source or source-adjacent — lockfiles, images, fonts, minified bundles,
vendored directories, and any file the repo itself marks `linguist-generated`. State the exclusions
in the inventory rather than applying them silently.

**Detect languages.** From the extensions present, plus the repo's own manifests (`package.json`,
`pyproject.toml`, `go.mod`, `Cargo.toml`, and so on). This determines the confidence the mechanical
passes can claim, and is recorded per stage:

- **JavaScript / TypeScript — first-class.** Imports and exports are statically enumerable, so
  unreferenced-export and unused-import findings are made by actual reference counting across the
  inventory, not by impression. These findings are labelled **mechanical**.
- **Everything else — best-effort textual.** The same categories are still examined, but by reading,
  not by resolving a module graph. These findings are labelled **textual**, and the plan says so
  beside them. Do not present a textual finding with mechanical confidence; the label is what makes
  the plan safe to act on.

**Detect what the repo already provides, and use it — never install anything.** Check
`package.json`'s `scripts` (and the equivalent for other ecosystems) for a lint, typecheck or
dead-code script, and check for the configs that back them (`eslint.config.*`, `.eslintrc*`,
`knip.json`, `tsconfig.json`, `.jscpd.json`). If one exists, run it read-only — never with `--fix`,
`--write` or any autofix flag — and fold its output in as mechanical evidence. If none exists,
proceed without it and say so in the inventory. **Never `npx`-fetch a tool the repo does not already
depend on**: it mutates the target's environment for a survey that promised to change nothing, and
its findings would be calibrated against no configuration the repo ever chose.

**Partition into stages.** Group by top-level directory under `<repoRoot>`, then split any group
that exceeds roughly **120 KB of source** into sub-groups along its own subdirectories, and merge
groups under roughly **20 KB** with a sibling. The cap is what keeps a stage inside one context
zone; the floor is what stops a repo with forty small top-level folders from producing forty stages.
Both are guidelines to be applied with judgment, not thresholds to be satisfied arithmetically — a
single 200 KB file is its own stage, and no partition is ever split mid-file.

**Write `00-inventory.md` before doing anything else** (see Output, below): the resolved
`<repoRoot>`, the file count and total size, the exclusions applied, the detected languages with
their confidence tier, which repo-provided tools were found and run, and the ordered partition list
with each partition's files and size. This file is what a later stage reads to know its own scope,
which is what allows a stage to run without the inventory still being in context.

## Stages 1..N — One partition each

Run the partitions in the inventory's order, one at a time. **A stage reads only its own
partition's files.** It does not read another partition's source, and it does not need a previous
stage's findings — that independence is the whole point of the partition and is what keeps each
stage inside one context zone.

Within a stage, dispatch **five read-only category subagents in parallel**, one per category, each
given that partition's file list and the inventory's confidence tier.

> **This mode's parallelism cap is 5, not the 2 stated in "Unattended mode" above.** That cap guards
> Step 2's per-ticket work, where subagent output feeds an apply branch that writes ticket files and
> flips statuses. Review mode has no apply branch at all — every agent here is read-only, single-
> purpose, and its output goes to a plan document a person then reads. One agent per category is the
> natural shape and is why the mode can be staged at all. The cap does not generalize back to Step 2.

Each agent returns findings in this shared contract:

```
Return findings as a JSON array. Each finding must have:
- "category": "dead-code" | "bloat" | "verbose-comments" | "unused" | "duplication"
- "confidence": "mechanical" | "textual"
- "title": one short sentence (10 words or fewer)
- "explanation": 2-4 sentences — what is there, why it is a problem, what removing or
  restructuring it would take. Name the risk if there is one.
- "file": file path relative to <repoRoot> — required
- "line": line number — required; for a whole-file finding, the first line of the construct
- "related": array of "<file>:<line>" for the other sites involved — required for duplication,
  empty array otherwise
- "effort": "trivial" | "contained" | "involved" — how much work removing it is, not how bad it is

Return ONLY a JSON array. No prose before or after. If nothing found, return: []
Read only. Do not edit, create, or delete any file. Do not run any command that writes.
```

The five agents:

- **Dead code** — exports nothing in the inventory imports, modules nothing imports at all,
  unreachable branches, functions only their own tests call. **On JS/TS, count references across the
  whole inventory, not just this partition** — an export used by exactly one other top-level
  directory is not dead, and a partition-local search would call it dead. Give this agent the full
  inventory path list for that reason. Flag, do not resolve, anything reached dynamically (a string
  key, a registry, a `require` built at runtime): report it as a finding whose explanation says the
  reference could not be proven either way.
- **Bloat** — files and functions past the point of being readable, deep nesting, parameter lists
  that have grown by accretion, and abstractions with exactly one caller. An abstraction with one
  caller is a finding, not a verdict: some exist to name a thing, and the explanation says which
  this looks like.
- **Verbose comments** — commentary that restates the code it sits above, comments describing
  behaviour that has since moved, and commented-out code. **Explicitly not in scope: comments that
  record a decision, a rationale, an incident, or a non-obvious constraint.** Those are the most
  valuable lines in a file and this pass must never propose deleting one. When in doubt, leave it.
- **Unused variables and imports** — the mechanical layer, and the one with the least judgment
  attached. On JS/TS this is reference counting within the file plus the module graph. Elsewhere it
  is textual and labelled so.
- **Duplication** — the same logic expressed in more than one place, including near-duplicates a
  plain text match would miss: the same shape with renamed identifiers, the same branch structure
  with a different constant, the same transformation written twice. Every finding names every site
  in `related`. Two similar-looking functions that would diverge under any real change are not
  duplication, and the explanation says so rather than the finding being filed.

**Write `NN-<area>.md` before starting stage N+1.** Not after several stages, not at the end — the
sequencing is the mechanism that makes the pass survivable. The file holds the partition's name, its
file list, the five agents' findings grouped by category, and any category that returned nothing
stated as "no findings" rather than omitted. An omitted category is indistinguishable from a stage
that crashed.

## Stage F — Synthesis into the plan

**Read the stage findings files. Do not read the repository's source again.** Synthesis works on
what the stages already established; re-reading source here is what would put the whole repo back in
one context zone and defeat the staging.

Group the findings into **proposed remediation stages**, each one a unit of work a person could pick
up and finish on its own. Group by what makes them one job — one directory's dead exports, one
duplicated helper and every site that calls it, one module's comment cleanup — not by category
across the whole repo, which would produce five unexecutable mega-stages.

**Size each proposed stage the same way Stage 0 sized the analysis partitions**: it must be
executable inside one context zone, by one person, in one sitting. A proposal that does not fit is
split until it does. State each proposed stage's file count and rough size so the sizing is
checkable rather than asserted.

Order the proposed stages by dependency first and risk second: mechanical, self-contained removals
before anything requiring judgment; anything touching a public interface last.

`plan.md` holds, in this order:

1. **Header** — `<repoRoot>`, the date, the file count and total size analysed, the detected
   languages, and which repo-provided tools were run.
2. **Summary** — finding counts per category, split mechanical vs textual, and a one-paragraph
   statement of what the codebase's health actually looks like. If the answer is "healthy, nothing
   here is worth a stage," say that plainly; a clean result is the useful outcome of a survey whose
   whole purpose was to look.
3. **The proposed stages**, in execution order, each **written to be translatable into a ticket
   without re-deriving anything** (see below).
4. **The review procedure** — how each chunk gets reviewed once it has actually been built (see
   below). One section for the whole plan, not repeated per stage.
5. **Deferred and unproven** — findings deliberately not put in a stage, with why. Dynamic
   references that could not be resolved, one-caller abstractions that look intentional, textual
   findings too uncertain to act on. This section is not filler; it is what stops the next run from
   re-litigating the same judgment calls.
6. **A closing line stating that nothing in the reviewed repository was changed**, naming the stage
   files it was synthesized from, and stating whether tickets were subsequently built from this plan
   — the answer is not known when the line is first written, so write it as "no tickets built from
   this plan yet" and update it if the user accepts the offer below.

### Writing a proposed stage so it translates into a ticket

The plan does **not** create tickets. But a plan whose stages have to be re-analysed before they can
become tickets has thrown away most of the work that produced it, so each proposed stage is written
in the shape a ticket needs, ready for a later, explicitly requested pass to lift. Per stage:

- **Title** — a real ticket title, in `ticketing.md`'s own style, not a section label.
- **Brief description** — the ~100-word gist, already in the form `## Brief Description` wants.
- **What it does and why** — enough that the stage is intelligible to someone who has not read the
  findings files, since a ticket lifted from it will outlive them.
- **The findings it covers** — `file:line`, category, confidence tier, effort. These are the
  acceptance criteria in raw form; write them so each one reads as a checkable statement.
- **Size** — file count and rough byte total, plus a complexity score against `ticketing.md`'s
  1/2/3/5/8 scale. This is what a later pass needs to decide whether the stage becomes one ticket or
  a parent with subtasks.
- **Dependencies** — which other proposed stages must land first, by their titles. Where one stage
  would make another's findings stale (deleting a module makes its comment findings moot), say so
  here rather than filing both as independent.
- **Risk** — what could go wrong doing it, in a sentence.

Group the stages into **one or more coherent bodies of work** where the grouping is obvious — all of
one subsystem's cleanup, say — and say which stages belong to which. That grouping is the hint a
later pass uses to decide what becomes a Story and what becomes its subtasks; it is a hint, not a
decision, and the plan does not assign ticket types or ids.

### Writing the review procedure

The plan ends by stating how each chunk should be reviewed **once someone has actually built it** —
this is the part that turns a list of cleanups into work that lands safely, and it belongs in the
plan because the right procedure depends on what the findings actually are. State it concretely, and
name the tools:

- **`/code-review`** on the chunk's diff — the general correctness pass. Say which effort level the
  chunk warrants and why: a mechanical unused-import removal does not need what a duplication merge
  across four call sites needs.
- **`/simplify`** where the chunk is quality-only — it reviews changed code for reuse,
  simplification and efficiency **and applies the fixes**, so name it only for chunks where applying
  is wanted. Never name it as a survey step.
- **`arc-code-review`** where the chunk lands as a PR, or as the local-diff review before one.
- **The repo's own checks** — the lint, typecheck and test commands Stage 0 already detected, named
  explicitly, since a dead-code removal's real proof is the suite still passing.

Say per stage which of these apply, not just as a generic list — a stage of mechanical removals and a
stage of judgment-heavy restructuring do not get the same treatment, and saying so is the point of
this section. **This list is expected to grow.** When a chunk's shape is not well served by anything
above, say what would serve it rather than forcing a fit; that gap is the useful signal.

Then present the summary and the proposed stage list to the user in the terminal, and **ask one
question: whether to build tickets from the plan.** A plan that requires the user to remember a
separate command before it becomes work is a plan that mostly does not become work; the offer is what
connects the survey to the backlog, and it costs one line.

The offer is an offer, and the shape of it matters:

- **Ask once, at the end, after the summary has been shown.** Never before the plan is written, and
  never per stage — a per-stage question turns reading a report into thirty decisions.
- **"No" is a first-class answer** and needs no justification. Say so in the question. A plan the
  user reads and declines to act on has already done its job; the point of the survey was to know.
- **The question is about ticket creation only.** Do not also ask which stage to start, do not offer
  to apply a fix, and do not offer to do the work. Those are separate decisions and none of them is
  this command's to prompt for.
- **The user may take part of it.** Accepting does not mean accepting every proposed stage — carry
  through whichever ones they name, and treat "all of them" as one possible answer rather than the
  assumed one.

**On "yes", this command still writes no ticket of its own accord** — it hands off to ARC-0554's
build-tickets-from-a-plan procedure, which is where id allocation, the per-ticket prior-art check,
the hierarchy check and the confirm-the-whole-tree step live. Until that ticket ships, an accepted
offer means filing them directly per `ticketing-creation.md`, following every one of those same
obligations by hand; it does not mean a quicker path that skips them. Either way the tickets are
written because the user said yes, not because the command decided its findings deserved a backlog.

**On "no", stop.** Do not re-offer, do not ask a narrower version of the same question, and do not
leave the plan in a state that implies a pending decision. The document is on disk and can be acted
on any time.

If the user instead asks for a stage to be *done*, that is an ordinary instruction they gave — done
through the ordinary mechanisms, never as this command acting on its own findings.

## Output location

```
<real-data-root>/arc_system/data/arc-audit/review/<project>/<YYYY-MM-DD>/
    00-inventory.md
    01-<area>.md
    02-<area>.md
    ...
    plan.md
```

`<real-data-root>` resolves exactly as Step 0 states — the OS userData root for a packaged install,
`CONDUIT_ROOT` for a dev checkout — and never the target repo and never the cwd. **The plan is
written to Conduit's data root, not into the repo being reviewed**, which is what lets this mode
review a repo it must not modify: writing a plan into the target would itself be a change to the
target.

`<project>` is the output-path project resolved above. `<area>` is the partition's top-level directory,
slugified. Create directories on first write. A second run on the same repo on the same day
**overwrites that day's folder** — a review is a snapshot, and two snapshots taken an hour apart are
not two results worth keeping. Runs on different days accumulate, which is what makes drift over
time visible.

Same gitignore treatment as `arc-code-review`'s archive: structure tracked, content not. These are
local working artifacts about one machine's checkout, not shipped source.

## Unattended invocation

Conduit's scheduled trigger does not fire this mode and should not be given it — a whole-repo pass is
not an overnight housekeeping sweep, and its output is a document requiring a person to read it. If
an invoker explicitly says a `review:` run is unattended, the only thing that changes is subagent
delegation: process each partition's five categories **sequentially in the main session**, no `Agent`
calls, same restriction and same reasoning as the ticket path's unattended rule. Nothing else
changes, because nothing else could — this mode has no confirm step to skip and no apply branch to
auto-run.
