**Summary:** Continue an interrupted Analyze, Dive, Plan, Orchestrate, Work or Review phase from the step it had reached — from the live context, or rebuilt from a recorded session — and never start it over.

A phase is a role a tab holds — Analyze, Dive, Plan, Orchestrate, Work, Segue, Review, Revisit, Cleanup, Debrief — and ARC-0738.1 records it
in flight from the moment it spawns until its own command calls `finish_phase`. A row that survives
means the phase stopped before its finish: an ESC, a crash, a closed window. This command picks that
phase back up.

It is not `arc-resume`. That one answers "what was I doing" from the handoff store and offers a
picklist. This one restarts **one specific phase** of one ticket, at the step it had reached.

**The point of this command is that it continues; it does not restart.** A phase started over from
nothing re-spends everything the interrupted run already spent and, worse, repeats its begin-side
writes — a second status flip, a second Activity Log line, a second plan-revision append. So wherever
the evidence below is missing, the answer is a `🟡` and a stop, never a fresh run.

## Step 1 — which form

- **No argument → the live form (Step 2).** This is what ARC-0738.3's resume button sends, after
  `claude --resume` has brought the interrupted conversation back into this tab. The context is live.
- **One argument → the `<sessionId>` form (Step 3).** A hand-typed resume in a fresh session, which
  has none of the interrupted conversation and must rebuild it from the record.
- Anything else — several arguments, a ticket ref — is neither form. Say
  `🟡 /arc-resume-action takes no argument, or one Claude session id` and stop.

## Step 2 — the live form

**The phase is the last phase command invoked in this conversation** — the last of `arc-build-plan`,
`arc-begin-work`, `arc-code-review`, `arc-conductor`, `arc-debrief`, `arc-revisit` or `arc-cleanup` that this session
ran, in slash, bare-word or alias form (`acr`). The last two are in the set so that Step 4's guard can see them;
leaving them out would resume whichever phase preceded them. An `arc-conductor` run is `analyze` when
invoked with `--analyze`, `dive` with `--dive` (ARC-0839.1b), `plan` with `--plan` — the parent's
Plan phase, `conductor-plan.md` (ARC-0900.8) — `orchestrate` with `--orchestrate` (ARC-0900.9), and `work` with none of the four. Its ticket ref is the one that command was given; a review has none and reads it from the
branch name, as `arc-code-review.md` itself does.

- **No phase command in this conversation** → **consult the record before concluding there is none**
  (ARC-0807). A `/clear` empties the conversation and leaves the `phase_runs` row untouched, and a tab
  that filled its context is exactly the tab a resume exists for. Resolve the port as Step 3.1 does,
  then ask by tab — the tab id survives a `/clear`, the session id does not:

  ```sh
  curl -s "http://127.0.0.1:<port>/phase-runs?tabId=$CONDUIT_TAB_ID"
  ```

  Nothing there, and this session's own id is known → the same route with `?sessionId=<id>`, which
  matches any id the run has held. The answer's `runs` is in Step 3.1's shape.
  - **A run found** → it is the phase. Say so in one line, before anything else:
    `🔵 Phase from the record, not the conversation — <project>/<id> <phase>`. The conversation that
    ran it is gone, so the live context is too: continue at **Step 3.3** with that run, exactly as the
    `<sessionId>` form would.
  - **Both empty, or `CONDUIT_TAB_ID` unset and no session id** → `🟡 No interrupted phase in this
    conversation — for a fresh session, run /arc-resume-action <sessionId>` and stop. Do not guess one
    from the tab title or the branch.
- **The last one was `arc-revisit` or `arc-cleanup`** → Step 4's guard.

Then re-read the ticket in full (the file has moved on since the conversation last read it, and the
conversation's copy may be the one the interruption cut short), and read that phase's command file
fresh from `<CONDUIT_ROOT>/arc_system/config/commands/`. Go to Step 5.

## Step 3 — the `<sessionId>` form

1. **Resolve the local API port** as the global `CLAUDE.md`'s `arc-verify` section does:
   `$CONDUIT_LOCAL_API_PORT`, falling back to `49213` only when it is unset. Then:

   ```sh
   curl -s "http://127.0.0.1:<port>/phase-runs?sessionId=<sessionId>"
   ```

   The answer is `{ ok, sessionId, runs }`, each run
   `{ project, id, phase, tabId, sessionId, sessionIds, startedAt, interruptedAt, cwd, priorStatus }`.
   `sessionId` is the run's latest; `sessionIds` is every id it has held, oldest first (ARC-0807) — a
   `/clear` issues a new one, and the id matched here may be any of them. A 400 means the id was empty;
   a refused connection means Conduit is not running — say which, and stop.

2. **`runs` empty** → `🟡 No in-flight phase for session <sessionId> — it already finished, or the id
   is stale` and stop. **Several runs** → take the first; the route returns them newest first.

3. **Guard the phase** per Step 4 before reading anything else.

4. **Find the transcript.** It is `~/.claude/projects/<slug>/<id>.jsonl`, where `<slug>` is the run's
   `cwd` string with every character that is not a letter or a digit replaced by `-`
   (`C:\Users\me\dev\conduit` → `C--Users-me-dev-conduit`). The slug is computed from the recorded
   string, so it works whether or not the directory still exists.
   - **`cwd` absent or null** — a row written before ARC-0738.2 recorded it →
     `🟡 This record predates the cwd column — the transcript cannot be located` and stop.
   - **Which `<id>`** (ARC-0807): try the run's `sessionIds` newest to oldest (`[sessionId]` when the
     list is empty), and take the first whose file exists **and** records the phase command being
     invoked — `arc-build-plan` or `arc-conductor` with `--plan` for `plan` (the row is `plan` either
     way: a leaf's own plan, or its parent's Plan phase, ARC-0900.8), `arc-begin-work` or bare
     `arc-conductor` (none of `--analyze`, `--dive`, `--plan` or `--orchestrate`) for `work`,
     `arc-conductor` with `--orchestrate` for `orchestrate` (ARC-0900.9), `arc-code-review` or `acr`
     for `review`, `arc-conductor` with `--analyze` for `analyze` and with `--dive` for `dive`
     (ARC-0839.1b), `arc-debrief` for `debrief` (ARC-0911.1). Which command the qualifying transcript ran is which `plan` this is — Step 5's
     evidence and Step 6's close both differ. An invocation is a user turn, not a substring: a `<command-name>/<name></command-name>`
     tag, or a user message whose whole text is the bare word with its optional arguments. A plain
     search for the name is not enough — a transcript that ran this command has this file's text loaded,
     and this file names every one of them. A later id whose transcript holds only resume attempts after
     a `/clear` is skipped; the work is in the one that ran the command.
   - **None qualifies** → `🟡 Transcript for session <sessionId> not found at <path>`, naming the slug
     folder and every id tried, and stop.

   Never search other project folders for a file of that name. A transcript found by guessing is one
   the record did not point at.

   **Then test the `cwd` itself for existence** (ARC-0807). A run whose worktree was torn down — the
   branch landed and `/arc-cleanup` removed it — is a different recovery from one whose worktree is
   intact, and the transcript alone does not say which this is.
   - **`work`, directory gone** → `🟡 Run's worktree <cwd> no longer exists`, followed on the next
     line by the transcript path found, and stop. The work's evidence was that directory's diff;
     nothing here can recreate it, and continuing would edit whatever checkout this tab stands in.
     **`orchestrate`, directory gone** stops the same way: Orchestrate runs only in the parent's
     worktree on its feature branch, and every unit spawn merges into that worktree.
   - **`plan`, `review`, `analyze`, `dive` or `debrief`, directory gone** → the same line and
     transcript path, then continue. None of these phases' evidence lives in the worktree's files —
     Analyze and the dive write only to ticket files in the store (ARC-0839.2), a parent's Plan reads
     only its leaves' files, and a debrief writes only to the data root (ARC-0911.1).

5. **Rebuild the phase from the transcript and that phase's evidence.** The transcript can be large;
   read its tail and its tool calls rather than the whole file. It establishes which command ran,
   which steps finished, and what the session was doing when it stopped.

   | Phase | Evidence beside the transcript |
   |---|---|
   | `plan` | **`arc-build-plan`** — none. The plan is written only on acceptance (`arc-build-plan.md` Step 8), so an interrupted plan has nothing on the ticket yet — the dive's findings are in the transcript alone. **`arc-conductor --plan`**, the parent's Plan phase — the leaf files: each unfinished leaf that carries an `## Accepted Plan` section is planned, and the rest are the frontier still to plan (`conductor-plan.md`, "Waiting"). The phase writes nothing itself, so the transcript's spawn answers say only what was requested; a leaf's file is what says it was planned. The resume re-spawns only the leaves still without a plan, in subtask order in batches under `run-unit-cap` (ARC-1282) — an `already-planned`, `in-planning` or `run-unit-cap` answer is expected, not a failure — and waits again until every unfinished leaf is planned. |
   | `orchestrate` | One `get_tree_status` on the parent, which is the whole state of the run (ARC-0900.9): each leaf's `status`, `runOf`, `held` and `workPhase`, the `in-run` and `claimed` exclusions, and `parent.runPaused` — the paused flag lives on the Orchestrate phase row, so it survives the restart. A pause has five causes, told apart by the leaf files and the parent's log: a `todo` leaf carrying an open `## Plan Rebuild Offer` means the exception path was underway, so resume at that path's wait (`conductor-orchestrate.md`, "The exception path"); a transcript whose last `Feature-merge conflict:` log line on the parent has no `Merge resolved:` or `Merge resolution abandoned:` after it means Orchestrate's resolution was underway, so first `git merge --abort` in the parent worktree if a merge is in progress, confirm the tree clean, and resume at step 2 of `orchestrate-merge-conflict.md` (ARC-1184); one ending on `Merge resolved:` means the resolution committed but the run was not yet unpaused, so resume at step 9 of `orchestrate-merge-conflict.md`, unpausing and relaunching the refused unit; one ending on `Merge resolution abandoned:` is a conflict left for the user, who resolves it before unpausing; anything else is a pause the user asked for, which stays paused until the user says otherwise. Only the first three resume: the first two into a wait, the third into a relaunch. Un-struck `(unit question)` bullets on in-run leaves are questions still to answer. The transcript adds only the answers already given and the exception-path rounds, which the end-of-run report lists. **Units in flight at the restart** — see below the table. |
   | `work` | The branch diff against its base and the worktree's state (`git status`, uncommitted edits) in `cwd`. |
   | `debrief` | The transcript's own `generate_debrief` answer: a path it answered means generation finished, and only `arc-debrief.md`'s Step 4 remains; no answer means re-run from its Step 2. The output path is the generator's to define, so it is read from that answer, never guessed (ARC-0911.1). |
   | `review` | The review archive, `<real-data-root>/arc_system/data/arc-code-review/self/<project>/`. An interrupted run is archived only at its own Step 7, so this run's entry is usually absent; the transcript carries its findings. |
   | `analyze` | The tree's subtask files — un-struck `## Open design questions` bullets carrying `file:line` evidence, subtasks it split off, stored dependency edges and concurrency-determination entries, `complexity` and `context_estimate` set through `set_field`, and `## Activity Log` entries — written as the pass goes (`conductor-analyze.md`, "What it writes"). Analyze writes no `## Deep Dive` and no Status line. An Analyze Activity Log entry on a subtask means that pass reached its writes there. The parent's container sections as well — an interface contract in its `## Shared Contract`, and any amendment to its bulleted `## Brief Description`, `## Revisions` or `## Activity Log` — which a resume reads as work already done and does not write again (ARC-0847). |
   | `dive` | The tree's subtask files — `## Deep Dive` `**Q:** / **A:**` entries, `## Locked decisions` items and struck or risk-accepted `## Open design questions` bullets, and an `## Activity Log` entry on each subtask written against an amended contract — written as each question is answered (`conductor-dive.md`, "What Dive writes"). The un-struck open questions are the frontier still to ask; a `**Status:** Complete` stamp marks a leaf the dive already finished. The parent's container sections as well — an interface contract in its `## Shared Contract` — which a resume reads as work already done and does not write again (ARC-0847). Of the parent's writes, only the cost entry in its `## Activity Log` is written at the end, so its absence is expected. (ARC-0839.2) |

   **Units in flight at the restart (`orchestrate` only).** A restart kills unit tabs as well as this
   one. A unit reading `workPhase: 'in-flight'` with `held: false` and not yet `devdone` lost its Work
   tab; one reading `active` with its `runOf` naming this run, `held: false` and `workPhase: 'none'`
   lost its Review or Land tab. List each with the phase it lost, and **continue it through its own
   phase resume** — the leaf's resume control on the Docket, or `/arc-resume-action` with that tab's
   session id — **never relaunch it fresh**: a fresh `spawn_phase('work')` would repeat its begin-side
   writes and discard where it stopped. Orchestrate waits on those units exactly as on any in flight.

   Read the ticket in full, and the phase's command file fresh. Go to Step 5.

## Step 4 — phases this command does not resume

- **`revisit` or `cleanup`** → `🟡 <Phase> is not resumed — re-run /arc-revisit <ref>` (or
  `/arc-cleanup`) and stop. Both are short and read-mostly; re-running them costs less than
  reconstructing where they stopped.
- **`segue`** → `🟡 Segue has no command yet — nothing to resume` and stop.

## Step 5 — confirm, then continue

**One `AskUserQuestion` before anything continues.** It names the ticket, the phase, and the last step
that completed — the command file's own step heading, e.g. `arc-build-plan.md Step 3 — the dive`. Two
options: continue from the next step, or stop. Nothing is pre-selected. A stop ends the turn with the
record left in place, so the phase is still offered for resume.

On continue, **pick up the phase's command file at the next step**, and follow it from there exactly as
written. Specifically, do **not**:

- re-run the phase's begin-side writes — its `active` status flip, its opening Activity Log entry, a
  plan-revision append, a claim — which the interrupted run already made;
- re-run a step the evidence shows finished, or re-derive a decision it recorded (a work session's
  accepted plan binds exactly as `arc-begin-work.md` says);
- start the phase over. If the evidence does not establish where it stopped, say so and stop.

**The phase's own terminal `finish_phase` clears the record, exactly as on a first run.** In the live
form it is called as the command file says. In the `<sessionId>` form it carries
`tabId: <run.tabId>`, `project: <run.project>` and `id: <run.id>`. This tab is not the one the record
names, so a finish without `tabId` would clear nothing and leave the phase offered for resume after it
is done. Without the ticket ref, the finish would clear whatever row that tab id holds last, and a
reused tab id can hold another ticket's run.

## Step 6 — the close

This command has no close of its own. The resumed phase renders the one its first run would have,
keyed on the phase as `close-catalogue.md`'s per-command table keys `arc-conductor.md` (ARC-0839.2):

- **`analyze`** → the catalogue's entry 9, Analyze. The dispatch rule would strand it — the entry
  says why.
- **`dive`, finished** → entry 10, Dive. **A dive that stops again with questions unanswered** was
  interrupted, not finished: it renders no close, and its record stays in place so the phase is still
  offered for resume, exactly as a stop at Step 5 leaves it.
- **`plan` from `arc-build-plan`** → entry 4, Plan created — the entry the per-command table gives
  `arc-build-plan.md`: its pickerless default form, in its run form for a `--run` leaf (ARC-1303).
- **`plan` from `arc-conductor --plan`, finished** → entry 13, Parent Plan, once every unfinished leaf
  carries an accepted plan. **A parent Plan
  that stops again with a leaf unplanned** was interrupted,
  not finished: no `finish_phase`, no close, and its record stays in place, as a dive's does.
- **`orchestrate`, finished** → entry 14, Orchestrate, once nothing is in flight or ready. **A run
  that stops again with units in flight** was interrupted: no `finish_phase`, no close, and its record
  stays in place.
- **`debrief`, written** → entry 15, Debrief, pickerless. A resumed debrief refused at its own Step 2
  or Step 3 renders no close, as on a first run (ARC-0911.1).
- **Every other phase** → the dispatch rule, applied to what the resumed phase produced — an
  implementation turn, a review.
