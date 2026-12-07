**Summary:** Re-calibrate the bytes-per-token anchor from a clean vanilla Claude Code session.

**Ack:** none — the command's own first line of output is the measurement.

## What this is

Conduit's boot-cost decomposition rests on one stored number: `bytesPerToken`,
the ratio that maps Conduit's measured surface bytes onto the tokens they
actually cost (ARC-0499). Conduit's share each run is `conduitBytes /
bytesPerToken`, and the harness is whatever is left of the boot total. Every
context-meter threshold is derived from it.

That number lives in `arc_system/data/measurements/boot.json` →
`bytesPerToken.current.value`, and this command is what writes it.
`BYTES_PER_TOKEN_SEED` in `electron/bootCost.js` is only the seed a fresh
record starts from, superseded by the first calibration.

It may only ever come from a spot check. **Never hand-pick a
plausible-looking one**, in either direction — see `electron/bootCost.js`'s
note on `BYTES_PER_TOKEN_SEED`: a hand-set anchor silently moves tokens between
Conduit's column and the harness's on arithmetic no measurement backs, hiding
growth in whichever direction the guess leans. Earlier calibrations have
already moved it well above the seed, so a high reading is not by itself a
reason to doubt one.

This command is that spot check.

## Preconditions — check these first, and stop if either fails

This command is the **one** command in this installation that must **not** run
in a Conduit-primed session. Its whole measurement is what a Claude Code
session costs to start with none of Conduit in it, so a session carrying the
arc-init preload cannot take it — the reading would include the very thing
being measured against.

1. `CONDUIT_ACTIVE` must **not** be set. If it is `1`, this session was primed
   by arc-init and cannot be measured. Stop and say: the spot check has to run
   in a plain session — use **Settings → Context Meter → Re-calibrate**, which
   spawns one.
2. The working directory must be the vanilla-session directory
   (`<data root>/measurements/vanilla-session`). If it is anywhere else, the
   reading is contaminated by whatever `CLAUDE.md` and auto-memory that
   directory loads, and the transcript lands in a directory the corpus reads.
   Stop and point at the same button.

Say nothing when both hold. The measurement is the first visible output.

## Steps

**1. Measure and report — write nothing.**

```
node "<CONDUIT_ROOT>/scripts/arc-baseline.mjs"
```

`CONDUIT_ROOT` is set in this session's environment (the plain spawn strips
only `CONDUIT_ACTIVE`); read it rather than hardcoding a path.

Print the script's output as-is. It reports this session's own boot total, the
Conduit-side median it is differenced against, the surfaces measured just now,
the resulting ratio, and the anchor it would replace.

If the script says the first assistant message has not been written to the
transcript yet, run it once more — that is a flush-timing race with the very
turn doing the measuring, not a failure.

If it refuses for any other reason — a CLI-version mismatch, too few samples,
a ratio outside the plausible band — report the reason verbatim and **stop**.
A refused calibration leaves the previous anchor in place, which is correct:
that value came from a real spot check, and a failed one is not evidence
against it.

**2. Ask before writing.**

The anchor is the single value every context-meter threshold derives from, so
the write is gated on a human looking at the candidate. Ask with the
`AskUserQuestion` tool, not in prose — one single-select question that names
the old value (with its date) and the new one, so it reads on its own while
the dialog hides the script output. Options:

- **Apply** — write the new value (step 3).
- **Keep current** — leave the existing anchor and stop.

If the Conduit-side sample is thin (n=1 or 2), say so in the Apply option's
description. Do not recommend either option; the point of the gate is the
human's own judgment. Proceed to step 3 only when the answer is Apply.

**3. Apply, only on a yes.**

```
node "<CONDUIT_ROOT>/scripts/arc-baseline.mjs" --write
```

Then report the stored value and stop. Nothing else about this session is
worth keeping — the vanilla boot total is deliberately **not** stored (ARC-0499):
keeping it would make every later reading depend on a base cost that moves
whenever the harness does, which is the coupling storing a ratio exists to
avoid.

## What not to do here

- Do not re-run the measurement in a Conduit terminal "to compare." The two
  numbers are not comparable and the corpus median already is the Conduit side.
- Do not write a value the script did not produce, under any circumstance,
  including one the user suggests. Offer to re-run instead.
- Do not update the context-meter thresholds by hand afterwards. The next
  boot-cost check reads the new anchor and shifts them itself.
