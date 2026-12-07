**Summary:** Start a Conduit dev session, load guidance vectors.

**Never read a guidance-vector file to render this banner** (ARC-0370) — `pty.js` already appended the
selected core+tone text to your system prompt. Print one line naming each vector by its own
`# Guidance Vector` heading, ` · `-separated, in the order they appear:

🔵 Guidance Vectors — Core v1 · 40 Eridani (Cold Logic) · Minimal

If no guidance-vector content is present at all (both core and tone unset, so nothing was appended),
print `🟡 No guidance vectors active this session`. Never recall a vector name to fill the gap.

This project is self-hosted: its own guidance-vector infrastructure lives under `arc_system/data` (tasks, procedures, notions) and `arc_system/config` (commands, integrations) — **never the current working directory**, regardless of how this command was invoked (hook-injected directive, `/arc-init` reload, or a standalone global Skill with no other Conduit context already loaded). If you don't already know `CONDUIT_ROOT` from context, read it from the environment (`echo $CONDUIT_ROOT` in bash, `$env:CONDUIT_ROOT` in PowerShell) — Conduit sets it dynamically on every terminal it launches, alongside `CONDUIT_ACTIVE`, and it varies per install/machine. NOT `~/do_better` (which doesn't exist on this machine) and NOT the `do_better-system/` payload in this repo's `reference/` folder (template/reference only, not live data). `arc_system/config` (read-only reference content — commands, directives, integrations) always resolves against `<CONDUIT_ROOT>/arc_system/config`. **`arc_system/data` does not** — it's `<CONDUIT_ROOT>/arc_system/data` only for a dev checkout; for a packaged install, the real writable data root is the OS userData convention for app name `conduit` (see `arc-init.md`'s "Data paths" for the exact resolution rule and per-OS paths), never `CONDUIT_ROOT` itself. Re-check the actual structure each run rather than assuming this doc's layout is complete — new subfolders get added over time.

## This command does not render a session recap (ARC-0454)

**`arc-start` never renders a session recap, on any path, with or without an argument.**
The recap lives in its own command, `arc_system/config/commands/arc-resume.md`, and runs only when
someone asks for it. (ARC-0569.3 retired `arc-recap`, which held it between ARC-0454 and then;
ARC-0569.6 retired the board it rendered, so `arc-resume` answers from the handoff store and from
nothing else.) Do not read that command file here, and do not
substitute a manual scan of the tasks folder for the recap that is no longer printed.

The reasoning ARC-0453 applied to argument-carrying tabs generalizes to every session: the recap's
cost is paid on every start while its value is intermittent — it answers "what was I doing" for a
human sitting down at an idle terminal, a minority of session starts. Making it opt-in inverts the
default rather than special-casing one kind of tab. (ARC-0453's argument gate is therefore gone, not
adapted.) Nothing in the *recap* decision branches on whether an argument is
present; the argument gate above the confirm line is a different decision and
does branch on exactly that.

## Exit-snapshot check

**Do not look for a snapshot file, and never delete one** (ARC-0525). The read-and-delete is code now: `arc-init-hook.mjs` sweeps every project directory under the tasks dir at SessionStart, consumes every `.last-exit-snapshot.json` it finds (written by `arc-end-hook.mjs` on an ungraceful exit), and clears them. Doing it in the hook is what makes the alert reliable — it no longer depends on this instruction being followed, and the write and read sides can no longer derive `<project>` differently.

So this step is a display step only. If the session-start context contains `🟡` exit-snapshot lines, print them verbatim here, in the order given — each with the indented line beneath it, when there is one, naming that process's recorded exit or a probable external kill (ARC-0906). If it contains none, say nothing about it — a clean exit isn't worth a line. The files are already gone by the time you see the lines, so nothing shown here is ever shown again.

## Recap pointer

After the snapshot check, print this line **unconditionally and verbatim**:

```
🔵 Handoff: run /ar to resume
```

It is static by design. Deciding whether there is anything worth resuming would require the very
handoff read this command no longer makes, so the line never varies and is never suppressed —
not by an argument, not by a Conduit that isn't running, not by an empty ticket set.

PR watch is no longer started here — `ghPipeline` now covers that surface directly, so this command doesn't touch `pending-reviews/queue.txt` or start a Monitor.

**Before confirming, check the dispatching message for an argument.** This is a
step of the routine, not an appendix to it — `arc-start`/`as` takes one optional
argument (see "Optional argument" at the foot of this file) and it arrives on the
very message that started this run.

- **Argument present** → read `arc_system/config/reference/arc-start-arguments.md`
  in full **now**, before the confirm line, and act on it after. **The turn does
  not end at "Ready to work." on this path** — the argument is work still owed.
- **No argument** → nothing further; the routine above is the whole command.

The gate is stated here, above the confirm line, rather than only in the section
below it: an instruction that ends the turn must never precede the instruction
that would extend it, or the second one is unreachable by construction.

Then confirm: "Guidance vectors loaded. Ready to work."

**If this session was injected with the trust-establishment protocol** (it appears only when something is untrusted), act on its step 2 now, at this point in the routine — it states which of its two branches applies on this machine. Nothing to do otherwise; a settled installation is never shown that content at all.

## Optional argument (ARC-0370 — rules not preloaded)

`arc-start`/`as` takes one optional argument, in two mutually exclusive forms — a leading `/` tells
them apart, since a ticket ref never starts with one:

- **ticket ref** `<project>/<id>` (e.g. `conduit/ARC-0109`) — the Docket's "Work on This" button;
  find that ticket and start working on it.
- **`/`-prefixed command name** (e.g. `/arc-source-control`) — run that command after this routine.

**Argument present → read `arc_system/config/reference/arc-start-arguments.md` in full first.** Its
resolution rules are specific (folders, status resolution, not-found handling, the no-transition
handoff) and improvising them puts the tab in the wrong state on a click already made.

**No argument → done.** Don't read that file; the routine above is the whole command.
