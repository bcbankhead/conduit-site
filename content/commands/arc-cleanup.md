**Summary:** Tear down branches whose work has already landed — worktree, local branch, remote ref — then offer any stale zero-commit branches separately. Given branch arguments, a named stale branch is torn down alongside the landed ones rather than offered.

**No arguments → read `arc_system/config/reference/arc-cleanup-sweep.md` in full and follow it**, with
this file's preamble and Steps 3 through 7 as its shared rules. Everything from Step 0a down to Step 3
is argument mode's alone (ARC-0475.2).

Tears down landed branches in the order ARC-0379's rule requires. **This command is launched from a
tab rooted in the repo's main checkout on purpose** (ARC-0400): a session standing inside a worktree
can neither remove that worktree — it would be deleting its own working directory — nor delete its
branch, since a worktree pins it. The repo being swept is not necessarily the one this tab is
standing in (ARC-0443.1); what matters is that the teardown is aimed correctly, which Step 3's call
does by taking the same `repoPath` the report was called with.

Deletions are presented before they happen and the remote deletion is confirmed separately. Do not
skip either confirmation, and never widen the teardown beyond what the report returned.

**Print every rendered tool result's text exactly as returned, as soon as it returns** (ARC-0475.2) —
the named report's blocks and every teardown call's. (The bare sweep's unfiltered report is the one
result that arrives unrendered; its Step 2 renders it.) The blocks are the record: never a prose
summary in place of them or after them, no restating any block, no rewording, re-sorting or
re-counting one. A session that paraphrased `Remote Refs(1)` once stated the ref "remains" when the block said it
was deleted — a second copy in prose is the copy that can disagree. The one text a tool returns for
you rather than for the transcript — the report's `execute_branch_teardown input:` — is read and not
printed.

## Step 0a — Invoked with branch arguments (ARC-0414, ARC-0500.1)

`/arc-cleanup <branch> [<branch> …]`: one or more named branches, in this tab's own repo, torn down
without asking. It is what `/asc land` runs in place in the Land tab after it lands a branch under
`merge` + `Auto` (ARC-0841.3b), and what the Docket's worktree picker hands over when several rows
are checked. **One branch is a list of one** — nothing below branches on how many
arguments were given.

- **No repo question.** The repo is this tab's own; the Land tab and the picker's tab stand in the
  main checkout precisely so that it is.
- **No teardown confirmation, and no stale-branch offer.** The arguments are the confirmation — they
  came from a landing or a selection the user confirmed one step earlier. A stale branch the caller
  *named* has already had the deliberate, per-branch decision that offer exists to collect (ARC-0573),
  so it is torn down; a stale branch the caller did not name is never offered.
- **Step 4 still asks.** A local delete leaves commits recoverable by hash; `git push origin --delete`
  does not, and that asymmetry does not care how the command was invoked. No argument, flag or setting
  skips it.

**The report, once.** Call `mcp__conduit__get_branch_cleanup_report` with `branches` set to the
arguments, in the order given. The server resolves every name against its own report with the
teardown's own gate — `git cherry`/merged-PR detection and the reflog-derived `no-commits`
determination, neither re-implemented here — and returns two texts:

1. **The verdict blocks, already rendered.** Print them verbatim as this turn's text output, before
   Step 4's question or the teardown call — they are the run's first blocks, and nothing that comes
   after reprints them. Every name lands in exactly one:
   - `Landed(<count>)` — goes to Step 3's `branches`. Nothing else in the repo is touched, however
     much else the report holds; a sweep is bare `/arc-cleanup`'s job.
   - `Stale - no commits(<count>)` — skipped for exactly `no-commits`; goes to Step 3's `stale`, junction
     unlink included, and is never rendered inside `Landed`.
   - A reject heading — `Unlanded commits`, `Dirty worktree`, `Occupied worktree`, `This tab's
     worktree` — refusals the report makes on safety grounds. Naming a branch overrides none of them.
   - `Not in this repo's report(<count>)` — a branch this repo does not have, or one already torn down.
   - A reason outside that set arrives as a `Remarks:` line, never a heading invented for it. One
     such reason is `feature-branch` (ARC-0882.3): a container's feature branch while the container
     has unfinished children — any status outside `devdone`, `complete`, `closed` — and is not
     itself `complete` or `closed` (ARC-0882): a finished container's branch is classified like any
     other, whatever its leftover children read. A `devdone` container still holds, since the rollup
     sets that before its own Land. The line names the
     container and its unfinished count. It is checked before the landed and `no-commits` tests, so a
     freshly cut feature branch is never `Stale` and one advanced only by main's fast-forward is
     never `Landed`; and naming the branch overrides it no more than any other refusal. It is torn
     down when the container itself lands (`arc-source-control.md`, *Parent teardown*), by which
     time every child is settled.
2. **The `execute_branch_teardown input:`** — the exact `branches`, `stale` and remote refs to
   confirm, or `Nothing qualifies`. Not printed.

**A mixed set is the normal case, not an error**, and **no question is asked about the branches that
did not qualify** (ARC-0500.1): the blocks are the whole of their account. A branch failing the gate
never stops the run or affects another branch's verdict.

**If nothing qualifies, perform nothing**: no teardown call, no remote question. Call
`mcp__conduit__prune_dead_registrations` (Step 5), print its result if it has one, and go to Step 7 —
a run that removed nothing is still a completed run.

If the report call returns an error — Conduit is not running, or the running app predates the tool
and its verdict cannot be trusted (ARC-0771) — print it verbatim and stop: no Step 4 question, no
teardown call. Never run the detection yourself with raw git — the report's exclusions are the safety
mechanism.

## Step 3 — Tear down, in one call (ARC-0475)

After every confirmation — in argument mode, Step 4's — print the progress line once:

```
Initiating Junction Teardown...
```

Then call `mcp__conduit__execute_branch_teardown` **once per repo** with `branches` (the landed set),
`stale` (the stale set; omit when empty), `deleteRemote` (Step 4's answer; `false` when there was
nothing to ask) and `repoPath` (the report's; omit for this tab's own repo). In argument mode every
value is the report's `execute_branch_teardown input:`, copied rather than derived.

**That call is the whole teardown.** Server-side, per branch, in ARC-0379's order: every junction in
the worktree unlinked through Node's own filesystem API and verified gone — a surviving one stops
that branch before anything recursive runs (ARC-0467); `git worktree remove`, then a check that the
directory is actually gone — one still on disk stops that branch with its branch kept, and is left for
the every-repo scope's orphan sweep rather than deleted (ARC-0967); `git branch -d`, never
`-D`, with git's refusal returned verbatim; and `push origin --delete` only when `deleteRemote` is
true, the branch has a remote ref, and its local delete succeeded. Then Step 5's registration sweep.
One branch failing never stops the others.

**The gate is the server's, not yours.** It recomputes the report at the moment of deletion and tears
a name down only if that report lists it as landed (`branches`) or skipped for exactly `no-commits`
(`stale`); anything else is refused with its reason, whatever was passed — so a tab that opened in
one of those worktrees since the report was read is still protected, and a feature branch whose
container gained an unfinished child since is refused as `feature-branch`, naming the container.

**Run no teardown command yourself.** No junction unlink, `git worktree remove` or `git branch -d`
before or after the call, and no retry of a branch it stopped on. If Conduit is not running, say so
and stop.

**The call returns the rest of the run, rendered**, per `output-grammar.md`:

```
Junction Cleanup(1):
- ARC-0611-tab-title-drift

Removed - landed(1):
- ARC-0611-tab-title-drift

Removed - stale(1):
- chore/adhoc-20260901-1140

Remote Refs(1):
- fix/ARC-0611-tab-title-drift

Registrations pruned(1):
- statusLine - repointed at the running install

Tickets to advance(1):
- ARC-0611 - active

Remarks:
- feat/ARC-0604-badge: refused, has commits not in the default branch.
```

Print it verbatim. **Its `Remarks:` is the run's last block** in argument mode — nothing is held back
and reassembled. A branch that failed partway is in no `Removed` block and is one `Remarks:` line
naming the step and what git said. `Remote Refs` is a record of refs actually deleted, never a
pending list. `Nothing was torn down.` is printed like any other result.

## Step 4 — The remote deletion, asked before the call

Asked as its own `AskUserQuestion`, immediately before Step 3's progress line, because its answer is
the call's `deleteRemote`. List only the qualifying branches with a remote ref — in argument mode the
input's `remote refs to confirm` — and say plainly the condition the call applies: **a branch's
remote ref is deleted only if its local teardown succeeds.** If there are none, there is nothing to
ask: pass `deleteRemote: false` and say nothing about this step.

**One question, however many branches and however many repos** (ARC-0443.2) — in argument mode the
only question the command asks at all. **It stays its own question, and the close does not carry it**
(ARC-0628.2): fusing an irreversible change to a shared ref with a tab close would make the tab close
the thing the user is actually clicking for. One answer must not stand in for both.

## Step 5 — The registrations the teardown just orphaned

Removing a worktree orphans every hook and `statusLine` path a Conduit launched from it registered in
`~/.claude/settings.json`; a dead `statusLine` silently starves every session's ContextMeter. **Step 3's
call already ran the sweep** (ARC-0475) — its `Registrations pruned` block. Call
`mcp__conduit__prune_dead_registrations` yourself only when no teardown call ran, or after the bare
sweep removed an orphan. Nothing orphaned prints nothing; a sweep that errored is a `Remarks:` line.

## Step 6 — Close out

**There is no closing summary** (ARC-0628.2). What was removed, and on which basis, is the `Removed`
split; what was left alone and why is the reject blocks; what failed is `Remarks:`. Re-stating any of
it in prose is the second copy that can disagree with the first.

**On a grouped cleanup tab that finished cleanly, the body is withheld** (ARC-0783) — all of it but
`Tickets to advance` and any `Remarks:` line, which are the two blocks the user still has to act on.
Those print, then Step 7's literal line, and nothing else — no `Landing NOT recorded` line either,
since Step 7 folds an unrecorded landing into that literal line, so the landing has one account
(ARC-0804.2). Whether the tab is one is not known until
`finish_phase` answers, so **on a clean finish make Step 7's `finish_phase` call before rendering any
of the body**, and render the body only after its answer. A run that withheld its close still prints
its body and reports why it stopped, grouped or not.

**`Tickets to advance` comes back from Step 3's call** (ARC-0475.2): the tickets whose branch was
removed and whose status has not caught up, each with its status named. `devdone`, `complete` and
`closed` are excluded — `devdone` is the *expected* status of a landed ticket, awaiting the user's
acceptance (ARC-0684). Do not flip any status yourself; that judgment is the user's, per
`ticketing.md`.

## Step 7 — The close (ARC-0585.2, ARC-0628.3, ARC-0783)

**First, call `mcp__conduit__finish_phase` with `phase: 'cleanup'` — only when the run finished
cleanly** (ARC-0738.1a), and before any of the body is printed (Step 6). "Finished cleanly" is the negation of
the withholding conditions below; a run that meets any of them does not call it, and a stopped or failed
cleanup stays in flight. A `cleared: false` answer is expected when this command runs inside another
phase's tab, and is not an error.

**Pass `outcome` on that call** (ARC-0797): `outcome: 'landed'` when this run removed a branch on the
landed basis — the run whose grouped form below reads `code merged` or `remote deleted, code merged` —
and `outcome: 'nothing'` otherwise, a stale zero-commit branch's removal included. `landed` stamps the
ticket's `landed_at` — on a container, its carried finished children's too (ARC-0926) — which the Close this Tabgroup modal's Cleanup row reads as `code landed`; the answer
says whether the landing reached a ticket. A `Landing NOT recorded` answer is reported differently in
the two forms (ARC-0804.2). In the picker form it is still one line, printed verbatim as the body's
last line — after its last block, immediately before the `---` — where nothing contradicts it. In the
grouped form it is **not** printed as a line of its own — it changes the close
line, below, so the run has one account of the landing rather than a bare `code merged` with a
contradicting line above it. An `outcome: 'nothing'` call records nothing, so `nothing to clean up` has
no such variant.

**Its answer picks the close.** Both of its success texts end `Tab grouped: yes` or `Tab grouped: no`:
whether the tab is its tab group's `Cleanup` member, read at that moment — not inferred from how the
tab spawned. A grouped tab in any other role answers `no` and takes the picker form.

- **`Tab grouped: yes`** — the grouped form. The open tab is the group's record that the ticket landed,
  and the user ends it by closing the group. Print exactly `remote deleted, code merged`, or `code
  merged` when this run deleted no remote ref (already gone, or left in place), or `nothing to clean
  up` when this run removed nothing. When the `landed` call answered `Landing NOT recorded`, print
  exactly `remote deleted, code merged, landing not recorded`, or `code merged, landing not recorded`
  when this run deleted no remote ref — `code merged` is a statement about git and stays true; what
  the line must not do is imply the ticket recorded it. Only `Tickets to advance` and any `Remarks:` line precede it
  (Step 6); otherwise no `Removed` split, no reject blocks, no `---`, no picker, and nothing after it.
  **Never call `close_tab`** — the server refuses `ARC_CLEANUP_SELF_CLOSE` for a grouped cleanup tab
  regardless.
- **`Tab grouped: no`, or the call failed** (refused, or Conduit unreachable) — the body, then entry 6
  below, unchanged. An unreadable signal takes the picker form, never the grouped one.

**Run in place by `/asc land`** (ARC-0841.3b) — the Land tab's teardown under `merge` + `Auto`,
whatever `finish_phase` answered: this run is the tail of that tab's report, and the Land tab raises
no close. Print the body in full, as Step 6 does for an ungrouped tab — a reject block such as
`Occupied worktree` is the Land tab's account of why nothing was removed — then the grouped form's
literal line, chosen by the same rules. No `---`, no picker, nothing of this run's own after it —
only the Land tab's Landed banner and its `flag_landed` call follow (`arc-source-control.md` L5,
ARC-1111) — and **never `close_tab`**. A run that withheld its close ends as it would anywhere else.

**`close-catalogue.md`'s entry 6, rendered exactly as that file states it** — read it by
`Grep`ping `^### 6\. ` with `-A 100` in `arc_system/config/reference/close-catalogue.md`, in parallel
with the report call. This file reproduces none of its picker. It substitutes for this session's
close and is the whole of it: do not also offer `/acr` or `/asc`.

The body ends with the last block, then the `---` separator, then the close — **nothing is printed
after the close**.

1. **Option 1** — call `mcp__conduit__close_tab` with `reason: ARC_CLEANUP_SELF_CLOSE` and **no `tabId`
   at all**; an omitted id means "close me". A refusal is a real answer: the tab is still open, so
   say so plainly and stop rather than reporting a close that did not happen. The reason is not free
   text, and this tool is used nowhere else in this command.
2. **Option 2** — call nothing. The tab stays open.

**The picker is not offered at all**, and the `---` is withheld with it, when a confirmation is
outstanding (Step 4, or the bare sweep's Steps 2, 2b, 2c), when `git cherry` surfaced a `+` line, or
when any step failed — from Step 3's call, any `Remarks:` line saying a branch *stopped* or *failed*.
A refusal at the gate, a remote ref already gone and a remote ref left in place are not failures of
this run. In those cases the run stops and the tab stays open; do not explain that the close was
withheld.

**When the picker is withheld because a step failed** — Step 3's call, or a `Remarks:` line saying a
branch stopped or failed — **call `mcp__conduit__flag_error` with no `tabId` as the run's last act**
(ARC-1089). A withheld picker leaves nothing on the tab saying it needs attention; the flag does, and
it stands until the user's next prompt in this tab. A failure of the call is reported in one line and
changes nothing else. An outstanding confirmation and a `git cherry` `+` line do not raise it: those
are questions put to the user, not failures. **A run that removed nothing still finished** and gets the picker — or, on a grouped
cleanup tab, the grouped form's `nothing to clean up`.

**The `finish_phase` call above precedes the picker** (ARC-0738.1a), and so precedes option 1's close.
The bare sweep (`reference/arc-cleanup-sweep.md`) closes through this step, so it takes the same
branch.
