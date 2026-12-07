**Summary:** Run this first to initialize ARC-System

Re-load Conduit's own arc-init primer into the current context — the same content a fresh session gets automatically via the `SessionStart` hook (`resources/claude-launch/arc-init-hook.mjs`) when Conduit spawns a claude tab. Use this when the automatic path didn't fire: most commonly because this session's `claude` process was started directly (a bare terminal, an IDE-integrated shell) rather than via Conduit's own "new claude tab" control, so no `--settings` was ever passed and the hook never got wired in.

## Step 1 — Detect whether this terminal is Conduit-launched

Every pty Conduit itself spawns (`electron/pty.js`, both `pty:spawn` and `pty:spawnClaude`) sets `CONDUIT_ACTIVE=1` and `CONDUIT_ROOT=<path>` in the child's environment. Check for it:

```
echo CONDUIT_ACTIVE=$CONDUIT_ACTIVE CONDUIT_ROOT=$CONDUIT_ROOT
```

(PowerShell: `"CONDUIT_ACTIVE=$env:CONDUIT_ACTIVE CONDUIT_ROOT=$env:CONDUIT_ROOT"`)

- If `CONDUIT_ACTIVE` is unset: this terminal was **not** launched by Conduit — env vars don't cross into a process from anywhere except its own parent, so there's no reliable way to still be "inside" Conduit without this. Tell the user plainly: `🟡 This terminal wasn't launched by Conduit (no CONDUIT_ACTIVE in env) — arc-init can't be auto-verified here.` Then stop, unless the user explicitly asks you to load the primer anyway despite that — in which case run Step 2 with `CONDUIT_ROOT` pointed at the current working directory instead, and say so.
- If it is set: proceed.

## Step 2 — Run the hook and follow what it emits

**Run the real hook rather than reading directive files yourself** (ARC-0368). It is the single source of truth for what a session start actually loads — which directives are advertised, how the trust line reads, whether Conduit is reachable, and what the ack block contains. Any hand-maintained restatement of that here goes stale the moment a directive is added or split, and has twice already.

```
CONDUIT_ACTIVE=1 node "$CONDUIT_ROOT/resources/claude-launch/arc-init-hook.mjs"
```

(PowerShell: `$env:CONDUIT_ACTIVE=1; node "$env:CONDUIT_ROOT\resources\claude-launch\arc-init-hook.mjs"`. That path is the same in a dev checkout and a packaged install.)

It prints one JSON object. Take `hookSpecificOutput.additionalContext` and treat that string as freshly-injected context for the rest of this session — exactly as if it had arrived via `SessionStart`. It already contains the resolved data-root and tasks-dir paths, the trust line, the ack block, the boot sequence, and one on-demand pointer per directive. **Follow its instructions as written**, including printing the ack block and continuing into `arc-start`. Do not dump the payload back to the user; the point of this command is a quiet reload, not a re-print.

Since ARC-0365 the payload carries no directive bodies at all — roughly 6,000 characters, not 45,000 — so this reload costs about what a real session start does. Reading every `.md` in the directives folder, which this command used to instruct, now costs several times more than the thing it is meant to mirror.

If the hook prints nothing, `CONDUIT_ACTIVE` did not reach it; if it errors, report that plainly rather than falling back to reading directive files by hand.

## Step 3 — Trust (don't attempt verification yourself)

The payload's own `Trust:` line is an already-performed check against this installation's `trust-state.json` — use it, don't re-read the file. If it reports anything untrusted, don't attempt the challenge/verify handshake on your own initiative: that only happens in response to the user typing the exact phrase `arc-verify`, per `~/.claude/CLAUDE.md`. It's fine to mention that option is available.
