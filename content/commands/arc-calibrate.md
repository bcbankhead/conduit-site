**Summary:** Report how far a project's context estimates are from what the work cost — per spend type and complexity band, from the spend ledger — and change nothing.

This is the reproducible measurement ARC-0705.14 added. Every accuracy figure quoted before it came
from a one-off script against the live database; this command runs the one computation of them,
`electron/db/calibrationReport.js`, through `mcp__conduit__get_calibration_report`. ARC-0705.15's
fitting and ARC-0705.16's time model read the same function, so a figure printed here is the figure
they fit from.

**It is read-only.** It writes no ticket, no status and no ledger row, and it recommends no
recalibration on its own: a hit rate drifting away from 90% is the recalibration signal, and acting
on it is ARC-0705.15's business, not this command's.

## Step 1 — the arguments

Both optional, in any order:

- a **project** name, e.g. `conduit`. Absent → the `Project:` line of this session's primer. No such
  line either → say `🟡 /arc-calibrate needs a project, e.g. arc-calibrate conduit` and stop.
- a **window**, written `<n>d`, e.g. `30d` — a positive whole number of days. Absent → all history,
  which is what ARC-0705.15 fits from. Any other form → say
  `🟡 A window is written <n>d, e.g. 30d` and stop; do not translate a variant.

## Step 2 — read the report

Call `mcp__conduit__get_calibration_report` with `project`, and `windowDays` only when a window was
given. A result starting `✕` is printed verbatim and the command stops; do not retry it, and do not
compute the figures another way — a second computation is the drift this command exists to end.

## Step 3 — render it

One heading per spend `type`, then one table per type, a row per band in the order the report gives
them:

| Method | Band | n | Ratio p10 / p50 / p90 | Actual p50 / p90 | Hit rate | Time on task p50 / p90 | User time p50 / p90 | Lead time p50 / p90 |
|---|---|---|---|---|---|---|---|---|

- **Ratios** to two decimals with an `x` (`1.84x`). **Actuals** as tokens, abbreviated (`95k`).
  **Hit rate** as a whole percentage.
- **Time columns** as hours and minutes (`1h 20m`); lead time as hours, or days past 48 hours. A
  column whose `n` is `0` reads `not measured` — never `0`.
- **A `belowMinimum` band** keeps its row, and its `n` cell reads `<n> ⚠` — under the report's
  `minBandN`, so not yet a figure to fit from. Never drop the row.
- No band at all → one line, `No scored tickets in this window.`

Then the report's `complexity` group, under a `Realized complexity` heading: one table, a row per
filed band in the order the report gives them:

| Filed | Tickets | Realized | Agree | Above | Below |
|---|---|---|---|---|---|

- No entry at all → one line, `No scored tickets in this window.`

Then the report's `planSize` group (ARC-0590.2), under a `Plan size` heading: one table, a row per
complexity band in the order the report gives them:

| Band | Tickets | Measured | Bytes p50 / p90 | Plan spend p50 / p90 | Net of boot p50 / p90 |
|---|---|---|---|---|---|

- **Bytes** as KB to one decimal (`3.4 KB`); a band whose `measured` is `0` reads `not measured` —
  never `0`. **Plan spend** as tokens, abbreviated, from `planActual` — gross, boot included.
  **Net of boot** the same, from `planNetActual`, the figure a plan term is fitted from; its `n` is `0`
  when no boot floor is known, and then it reads `not measured`, never `0`.
- **Measured** as `<measured> of <tickets>`: the rest have no `## Plan` section, and are not
  measured rather than empty.
- No entry at all → one line, `No scored plan spend in this window.`

Then the report's `byModel` group (ARC-1240.5), under a `By model` heading: one table per spend
`type`, a row per band × model in the order the report gives them:

| Band | Model | n | Ratio p10 / p50 / p90 | Actual p50 / p90 | Hit rate | Mixed |
|---|---|---|---|---|---|---|

- **Model** as the report gives it: `unknown` is a row with no recorded model, never Opus.
- **n, Ratio, Actual and Hit rate** are single-model pairs only, formatted as the band table above;
  `belowMinimum` reads `<n> ⚠`. A row with `n` `0` reads `—` in Ratio, Actual and Hit rate.
- **Mixed** as `<pairs> pairs · <share>%` — the pairs that also ran on another model, and this
  model's whole-percentage share of their tokens; `—` when `mixed.pairs` is `0`.
- No entry at all → one line, `No scored tickets in this window.`

Then the report's `complexityByModel` group, under a `Realized complexity by model` heading: one
table, a row per model × filed band in the order the report gives them:

| Model | Filed | Tickets | Realized | Agree | Above | Below | Phase iterations p50 / p90 |
|---|---|---|---|---|---|---|---|

- **Model** is the model a ticket's work actual rows ran on — a Plan on another model does not
  change it; `mixed` is a ticket whose work rows ran on more than one model. A ticket with no work
  row is read across all its actual rows instead.
- **Phase iterations** reads `not measured` when `phaseIterations.n` is `0`.

Then the report's `tabs` group (ARC-1148.1), under a `Tabs` heading: one line, `Cap: <cap>` (tokens,
abbreviated), or `Cap: not available` when `tabs.cap` is null; then one table, a row per entry of
`tabs.byType` in the order the report gives them:

| Type | Tabs | In zone | Share | Total p50 / p90 |
|---|---|---|---|---|

- **In zone** as `<inZone> of <n>`; **Share** as a whole percentage; **Totals** as tokens,
  abbreviated.
- **A row with `verdict: false`** (`orchestrate`) reads `no verdict` in both In zone and Share.
- **A null cap** → every other row's In zone and Share read `—`.
- No entry at all → one line, `No tab spend in this window.`

Then the report's `subagents` group (ARC-1148.2), under a `Subagents` heading: one line per entry of
`subagents`, in the order the report gives them:

`<type>: <agents> subagents in <tabs> tabs · <total> total · per subagent p50 <p50> / p90 <p90> ·
main thread <mainThreadTotal>`

- Every figure in tokens, abbreviated. Subagent spend is recorded apart from the main thread and
  is never counted in `Tabs` or any band; never add the two figures together.
- A subagent and `mainThreadTotal` are typed per row, a subagent by its tab's run type at stop
  time, while `Tabs` types a tab by its first row. A subagent run during a `ticket_writing` slice of
  a work tab lists under `ticket_writing` here while its tab lists under `work` in `Tabs`.
- `unattributedAgents` above zero → one more line, `Unlinked tabs: <n> subagents`.
- No entry and `unattributedAgents` zero → one line, `No subagent spend in this window.`

Then, in this order:

1. **Not reported** — one line, every `notReported` entry with its reason:
   `Not reported: <metric> (<reason>) · <metric> (<reason>)`. A breakdown the report cannot make
   is named, so its absence is never read as a zero.
2. **Exclusions** — one line, every reason with its count, zeros included:
   `Excluded: parent <n> · no-complexity <n> · no-first-estimate <n> · no-actual <n>`. The report
   states its exclusions so that nobody reads a band as covering tickets it left out; printing only
   the non-zero ones would hide which rules ran.
3. **Coverage** — `Coverage: <pct>% (<attributed> attributed, <unattributed> unlinked; scratchpad
   excluded)`, or `Coverage: no spend recorded` when it is null.
4. **Window** — `Window: all history`, or `Window: last <days>d, from <from> (<outsideWindow>
   tickets outside it)`.

Print the figures; do not explain how a percentile or a ratio was computed. A reader who wants the
method has the tool's own description.

## Step 4 — the close

`close-catalogue.md`'s dispatch rule. This command changes no code and files nothing, so it lands
wherever the tab itself lands it; it has no close of its own.
