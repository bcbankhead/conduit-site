**Summary:** Run Conductor against one ticket and its subtasks — a pre-dive gate on a hand-typed run (skipped when the Docket's modal already asked), then Analyze, Dive and Plan, each in its own phase tab and each handing off to the next without asking, and Orchestrate once the tree is Conductive.

Runs Conductor against a single Story/Task/Bug and its subtasks, one phase per tab. **Each phase tab
loads only its own directive** (ARC-0900.7): an Analyze tab follows
`arc_system/directives/conductor-analyze.md`, which produces the tree's shape — scope checks, splits,
dependency edges, estimates; a Dive tab follows `arc_system/directives/conductor-dive.md`, which asks
every open question on the leaves that need one and records the answers there; a parent Plan tab
follows `arc_system/directives/conductor-plan.md` (ARC-0900.8), which spawns one Plan tab per
unfinished leaf in batches the run's tab-group ceiling admits and waits until every unfinished leaf
carries an accepted plan (ARC-1282). All three are read-only against
code; their writes are ticket writes. An Orchestrate tab follows
`arc_system/directives/conductor-orchestrate.md` (ARC-0900.9), which launches each ready unit's Work
tab and answers the questions units route to it. A bare ref selects its target through
`arc_system/config/reference/conductor-rules.md`'s "Selecting the target"; on a Conductive tree it
spawns Orchestrate and ends (step 3).

The Docket's **Begin Work** button is the normal way in, on a ticket that has subtasks — it sends this
command with that ticket's ref (ARC-0095). A ticket without subtasks is spawned with `as <project>/<id>`
instead, decided by `usesConductor`, the same `task.children` rule the Conductive chip reads. This
command is also the manual equivalent, for re-runs and testing; pointed by hand at a ticket with no
subtasks it simply runs that ticket as a single job, the way an ordinary Begin Work would have.

**A parent arrives here Conductive or not** (ARC-0095.7). Nothing disables Begin Work, and this command
does not turn a non-Conductive tree away — that tree is precisely what the readiness half exists to
resolve. The Conductive gate guards *execution* instead (`conductor-rules.md`, "Conductive — the gate
on execution"): a bare ref spawns Orchestrate on a Conductive tree, and on any other puts the
pre-dive gate, naming the tickets holding it shut
and their question counts.

## Usage

`arc-conductor <project>/<id> [--analyze | --dive | --plan | --orchestrate]`

e.g. `arc-conductor conduit/ARC-0095`. The ticket ref is required.

**The markers are not for hand-typing.** They are what a phase tab's prompt
carries — the Docket's pre-dive modal and `mcp__conduit__spawn_phase` both put
them there (`beginWorkPrompt`, `electron/commands.js`) — and they carry the answer
already given: `--analyze` means Analyze, `--dive` the dive, `--plan` the parent's Plan
phase, `--orchestrate` its Orchestrate phase (ARC-0900.9). A marked prompt is that phase's tab, and that phase alone runs in it. A bare ref — which is what typing this command produces — means nobody has been
asked, and on a non-Conductive tree the gate in step 4 is this session's to put; on a Conductive
one step 3 spawns Orchestrate. Those five forms are every prompt
`beginWorkPrompt` composes for a Conductor tab. `conductor-rules.md`'s "Arriving already answered"
tabulates them and explains why bare is deliberately the ungated form.

**Each phase runs in its own tab** (ARC-0839.2), and **Analyze, Dive and Plan hand off
without asking** (ARC-0900 decision 20; Plan hands off only once every leaf is planned, its Plan tabs
spawned in batches, ARC-1282). A bare run that is answered Analyze or Dive
spawns that phase's tab and ends, and one on a Conductive tree spawns Orchestrate and ends; a
finished Analyze tab spawns the Dive tab; a finished Dive tab spawns the parent's Plan tab; a
finished Plan tab spawns Orchestrate.
No tab runs two phases.

## Steps

1. **No argument — stop.** Report that a ticket ref is required and point at the Docket's Begin Work
   button on a parent ticket. Deliberately not a picker: the Docket already shows every candidate with
   its type and children visible, and a terminal-prompt copy of that surface would be strictly worse.
2. Resolve the ref per `arc_system/config/reference/arc-start-arguments.md`'s "auto-start a ticket"
   rules — split on the first `/`, allow a legacy status prefix, and stop with
   `🟡 Ticket <ref> not found` rather than guessing at a different ticket.
3. **A `--analyze`, `--dive`, `--plan` or `--orchestrate` tab reads only its own phase file.** Assemble the tree
   yourself — the parent's file in full and every subtask file, ids shaped `<id>.<n>`, matched on the
   id in the filename — and go to step 5 (`--analyze`), step 6 (`--dive`), step 9 (`--plan`) or step 10
   (`--orchestrate`). A parent with no subtask files, or
   of `type: epic`, is not a tree any phase runs on: say so and stop. Of
   `arc_system/config/reference/conductor-rules.md` it reads only the sections its phase file or close
   cites — a reference file, with no ack line to print.

   **A bare ref follows `conductor-rules.md`'s "Selecting the target"** to assemble the tree and branch
   on it: no subtasks → read the ticket and work it as a single job, and stop here; an Epic →
   ARC-0457, not built; a **Conductive** tree → call `mcp__conduit__spawn_phase` with the ticket's
   `project`, `id` and `phase: 'orchestrate'`, report what it answered — `<project>/<id> Orchestrate
   requested...`, or a refusal as `✕ [<gate>] <reason>`, not retried and not worked around — and stop,
   rendering no close; the Orchestrate tab renders it. Otherwise continue.
4. On a **non-Conductive** tree reached with **no marker**, follow `conductor-rules.md`'s "The pre-dive gate"
   before computing any frontier — state the ticket count, the estimated question count and duration
   (as the two bare lines that section specifies, never the derivation behind them) and which
   tickets hold Conductivity shut, say plainly that the session will ask and then wait, and offer the
   four answers: analyze the tree, begin the deep dive, start the first ready subtask instead, or
   cancel. A Conductive tree with no marker never reaches this step — step 3 spawned Orchestrate.

   **The Analyze and Dive answers spawn that phase's tab and end the turn** (ARC-0839.2). Call
   `mcp__conduit__spawn_phase` with the ticket's `project`, `id` and `phase: 'analyze'` or `'dive'`,
   report what it answered — `<project>/<id> <Phase> requested...`, or a refusal as `✕ [<gate>]
   <reason>`, not retried and not worked around — and stop. No Analyze pass and no frontier runs in
   this tab. The phase tab's prompt carries the marker, so it does not ask again. **The Dive answer
   runs no Analyze at all** (ARC-0900.7): no splits, edges or scoring happen on that path, and the leaves it dives may stay unscored.
   That is accepted, not a defect (`conductor-dive.md`, "Scope"); the Analyze answer is the one that
   produces shape, and it hands off to the Dive itself.

   **A `--analyze` or `--dive` marker means the gate was already answered — do not ask again**
   (ARC-0570.2). This tab is that phase's tab, and the phase runs here: `--analyze` goes to step 5,
   `--dive` to step 6. Neither runs the other. Never infer the answer from anything other than the
   marker: absent it, the gate is put.
5. **Analyze** — read `arc_system/directives/conductor-analyze.md` in full, print its ack line, and
   follow it. It produces shape: scope checks against the code, splits of over-budget leaves,
   dependency edges and estimates, with each contradicted premise raised as an un-struck
   `## Open design questions` bullet. It never writes `## Deep Dive`, never changes a Status line and
   never resets a leaf. It ends with `finish_phase('analyze')` and `close-catalogue.md`'s entry 9,
   which spawns the Dive tab without asking.
6. **Dive** — read `arc_system/directives/conductor-dive.md` in full, print its ack line, and follow
   it. It does not open with Analyze. Its scope is the unfinished leaves without a `Complete` dive or
   with un-struck open questions; every other leaf is untouched, and an explicit re-dive is a leaf's
   `**Status:**` set to `Incomplete`, which Dive itself never sets. It asks through the adapted
   interrogation skill when one is configured, and takes recommended answers unasked when
   `autoAcceptRecommendations` is on.
7. **A Dive is finished only when its frontier is empty**, and then calls `finish_phase('dive')`
   and closes with `close-catalogue.md`'s entry 10, which spawns the parent's Plan tab without asking.
   **A Dive that stops with questions still unanswered was interrupted, not finished** (ARC-0839.2):
   no `finish_phase` call and no close, and `/arc-resume-action` picks it up at the question it
   reached. Executing a tree with open questions is the one thing the gate exists to prevent, and
   nothing here offers a way around it.
8. **No handoff flips a status.** Status belongs to the run, per `conductor-rules.md`'s "Status and
   Activity Log discipline": each unit's own tabs flip that unit as it starts and finishes. Execution
   never runs in an Analyze, Dive or Plan tab.
9. **Plan** — read `arc_system/directives/conductor-plan.md` in full, print its ack line, and follow
   it. It spawns one Plan tab per unfinished leaf without an accepted plan, with `spawn_phase('plan')`
   and `runOf`, each primed `/arc-build-plan <ref> --run`, in batches: on `run-unit-cap` it waits for a
   plan to be accepted, its Plan tab closing at its Stop, and spawns the next. It plans nothing itself.
   Once every unfinished leaf carries an accepted plan it calls `finish_phase('plan')` and closes with
   `close-catalogue.md`'s entry 13, which lists every leaf's assumptions and spawns Orchestrate without
   asking. A wait that ends with a leaf unplanned was interrupted: no `finish_phase`, no close.
10. **Orchestrate** — read `arc_system/directives/conductor-orchestrate.md` in full, print its ack
   line, and follow it. It runs only in the parent's worktree on its feature branch, prints the
   schedule without a proceed question, launches each ready unit's Work tab with
   `spawn_phase('work')` and `runOf`, answers unit questions from the leaves' files, and pauses the
   run for the exception path through Dive and Plan. It implements nothing and integrates nothing but a
   `feature-merge-conflict`, which it resolves in the parent worktree and commits on the feature
   branch, never pushed, pausing only when it cannot resolve it. A finished
   run calls `finish_phase('orchestrate')` and closes with `close-catalogue.md`'s entry 14; an
   interrupted one renders no close and stays in flight for `/arc-resume-action`.
