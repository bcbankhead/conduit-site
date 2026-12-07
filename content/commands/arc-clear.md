**Summary:** Write one handoff entry for this session, then hand off so the window can be cleared.

Writes a single handoff entry into the current repository's own day file — what this
session did, and what is likely next — so the context window can be
cleared and the work picked back up by `/ar` without re-deriving anything.

**Read `arc_system/config/reference/handoff-format.md` in full before
writing anything.** It is the authority on the path, the repository key,
the six fields, the newest-first insertion and the three-entry cap.
Nothing about the format is restated here; the two would drift, and the
drift would be silent.

**This command cannot clear the context.** `/clear` is a harness command.
`/ac` writes the entry and then tells the user to type `/clear` — that
instruction is the end of the command, and the output must never read as
though anything was cleared.

## What it does

1. **Resolve the repository key** per the format's rule —
   `basename "$(dirname "$(git rev-parse --git-common-dir)")"`, which
   resolves to the main checkout's name even from inside a worktree. If
   this is not a git repository at all, print
   `🟡 Not in a git repository — no handoff written` and stop. Do not fall
   back to the folder name.

2. **Compose the entry from the session in view**, not from stored fields:

   - **Did** — an honest retrospective of what this session actually did,
     including what was tried and abandoned and why. This is the half
     nothing else in the store holds: `nextAction` is forward-looking and
     non-accumulating, and Chronicon only records status changes, so a long
     session on an already-`active` ticket leaves no trace otherwise. Write
     what happened, not what was supposed to happen — a session that got
     nowhere records that it got nowhere.
   - **Next** — one claim about what is likely next, specific enough that
     `/ar` can offer it as a picklist entry without re-reading anything.
     "Continue ARC-0569.2" is not specific enough; name the actual move.
   - **Tickets** — every ticket id the session actually touched, not only
     the one the tab was spawned for.
   - **Cross-repo** — any repository other than this one whose files the
     session read or changed, by the same key rule. `none` if there were
     none.

3. **Cite `nextAction`, never write it.** For each touched ticket, read its
   file and look for a `## Next Action` section. Where one exists,
   reproduce its value **verbatim** on its own line, attributed to that
   ticket id, in the form the format specifies. Do not paraphrase it, do
   not reconcile it with the **Next** line above, and do not update it.
   Where the two disagree, that disagreement is information and both are
   shown — the ticket stays the system of record and this entry is a
   citation of it.

4. **Append the entry** exactly as the format's "Appending an entry, and
   the cap" section describes: create this repository's day file,
   `handoff/<repo>/<year>/<month>/<day>.md`, and its directories if needed,
   insert directly under the `# <YYYY-MM-DD>` heading above the existing
   entries, then evict the oldest entry if the file now holds more than
   three. No other repository's file is read or written.

5. **Report and hand off.** Print the entry as written and the file path it
   landed in, then the handoff instruction. No confirmation step before the
   write — the whole value of this command is one invocation at one known
   moment, and a round trip at exactly the moment the user means to clear
   defeats it. A wrong entry is fixed by editing the file.

## What it must not do

- **No `set_status`, no `set_progress`, no MCP call of any kind.** This
  command writes one markdown file and nothing else. It therefore cannot
  fail partway and leave ticket state disagreeing with the handoff.
- **No ticket edits.** Ticket files are read for their `## Next Action`
  and nothing more.
- **No claim that the context was cleared.** See above.

## Output

The entry as written, the path, then exactly:

```
Type /clear now. Run /ar after clearing to pick this back up.
```
