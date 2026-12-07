**Summary:** Turn a day's scratchpad branch into tickets — one misc-work ticket, or a fan-out into real stories and tasks.

A dated scratchpad branch is only half a tether. `chore/scratchpad-<YYYYMMDD>` makes the day's work
findable; this command makes it *accounted for*: "I did the following misc stuff today" when that is
the truth, and several real tickets when the day quietly contained them.

It is asked for on demand, and `/asc` run from a scratchpad worktree offers it — before the commit
split, so the ids this command files are still available to be named in the commit subjects
`arc-source-control.md` step 4 writes.

**Its input is the branch, never the conversation.** Everything it decides comes from the commits,
the diff and the pending working tree, so it behaves identically after a `/clear` and on a branch
this session did not create.

## Step 1 — the gate

Read the current branch: `git rev-parse --abbrev-ref HEAD`. It must match `chore/scratchpad-<YYYYMMDD>`
exactly — eight digits, no suffix.

Anything else, including the default branch and an ordinary ticket worktree, prints one line and
stops:

```
🟡 arc-scratchpad runs only on a scratchpad branch — this is <branch>
```

**Do not sweep for a scratchpad worktree elsewhere, and do not ask which day was meant.** The
scratchpad tab's own cwd is `.conduit/scratchpad/<repo>`, which is not a checkout of anything; a session
standing there has no branch to capture, and ARC-0612.2's policy already routes its repo edits into
the dated worktree, which is where this command is run.

**Once the gate passes, call `mcp__conduit__declare_spend_type` with `type: 'ticket_writing'`**
(ARC-0705.5): this command's whole subject is filing tickets, so the context it spends is charged as
that rather than as the tab's own type. It takes no ticket — the spend lands on whatever ticket this
tab is attributed to, and a scratchpad tab attributed to none answers `No change`, which is not an
error. **Every exit after this point calls it again with `type: 'revert'`** — Step 7's report, and any
stop before it. A refusal or an unreachable Conduit is reported in one line and does not stop the
command.

## Step 2 — read the branch

Resolve the base with `git merge-base <defaultBranch> HEAD`, then read all four of these:

- `git log <base>..HEAD` — every commit's subject **and** body.
- `git diff <base>...HEAD --stat` — the shape of the day.
- The diff content itself, for the files that matter. A day of scratchpad work is usually small; read
  it rather than inferring from filenames.
- `git status` and `git diff` — the **pending** working tree. During `/asc` the day's last edits are
  not committed yet, and a capture that read only the commits would file a ticket for two-thirds of
  the day.

Nothing else is input. Specifically: not this conversation, not a plan someone remembers writing, not
another tab's work. If the branch holds nothing at all — no commits over the base and a clean tree —
say `🟡 Nothing on <branch> to capture` and stop. That exit belongs to a hand-typed run: `/asc` has
already stopped at its own step 1 on a branch in that state, so it never arrives here.

## Step 3 — judge the shape

Group what you read into units of work. A unit is a set of changes made for one reason; the files
they touch are evidence, not the grouping.

**The line between a ticket of its own and the misc pile is the one the guidance vectors already
draw:** a unit that would earn a plan — more than one file changed in a coordinated way, or a
non-obvious approach — is its own ticket. Everything mechanical and self-contained, with no new
surface and no design decision in it, gathers into the misc ticket.
`ticketing-creation.md`'s complexity anchors say the same thing from the other side: a `1` belongs in
the pile, a `2` or more is its own ticket.

A day is frequently both, and the proposal is then a fan-out **plus** a misc ticket for the
remainder. Do not force a day into one shape because the command's summary names two.

## Step 4 — prior art

Run `ticketing-creation.md`'s prior-art check, read in full at this moment rather than from memory.

This step is called out on its own rather than folded into the filing because a day of scratchpad
edits is the likeliest place in this system for a duplicate to be filed: the work was done before
anyone looked for a ticket, which is the exact inversion of the order the check assumes.

## Step 5 — ask once

One `AskUserQuestion`. The proposal is a judgment the user corrects; no shape is ever applied
silently.

State the proposed shape in the question text — each ticket that would be filed, named, with its
type, one line each. The options:

1. **File as proposed** — the shape from step 3.
2. **One misc ticket** — collapse the whole day, whatever step 3 concluded.
3. **File nothing** — the capture is declined and the command stops, having written nothing.

Where step 3 already concluded a single misc ticket, options 1 and 2 are the same thing: drop option
2 rather than offering the same answer twice.

## Step 6 — file

`mcp__conduit__create_ticket` per `ticketing-creation.md` in full — every field it requires, its
`brief-description` rule, its prior-art verdicts from step 4, its unwrapped prose.

**The misc ticket is a real ticket, not a diary entry.** `type: task` — internal work with no single
directly-noticeable outcome — unless the fan-out says otherwise. It carries a real
`## Acceptance Checklist`: what landed and what it means, one item per unit, each stating something
that can be checked. Items describing work that is already on the branch are filed open and resolved
by the person who reviews the landing, exactly as on any other ticket; do not pre-mark them.

**Every filed ticket names the branch that carries it**, in its `detailed-description`: the literal
`chore/scratchpad-<YYYYMMDD>`. That is the ticket-to-branch half of the cross-reference. The
branch-to-ticket half is the commit subjects — which is why this command runs before they are
written, not after.

## Step 7 — report

The filed ids, one line each with the title. Then one line naming those ids as the ids the commit
subjects must carry. Then `mcp__conduit__declare_spend_type` with `type: 'revert'` (Step 1).

Where this ran from `/asc`, that report is what step 3 of `arc-source-control.md` consumes: the ids
go into the subjects it writes, and step 9a resolves them from the commits by its own existing rule,
with nothing handed to it from outside.
