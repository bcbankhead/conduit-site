**Summary:** Read the Notion, `/arc-code-review` and Autogenesis buffers, find the misses that repeat, and propose each as a guard test, a directive edit or a ticket — filed only on an explicit yes, isolated misses left alone.

Conduit writes buffers that record a thing that went wrong once, and a human reads each entry once
before it scrolls away. Nothing looks across them for the thing that went wrong **repeatedly**, which
is the only kind worth turning into a rule (ARC-0877). This command is that read.

**The threshold is the design.** A miss repeated across tickets or runs is evidence about the
environment, and the environment can be changed. An isolated miss may be nothing at all, and no rule
fixes it. A pass that promotes everything fills the constraint set with one-off trivia and makes the
next dive read noise — so below the threshold an observation is reported and left alone.

**The threshold filters; the bound caps a run.** The first real run passed about sixty clusters over
the threshold — more than anyone can judge in one sitting. So a run proposes **at most four**
candidates, the four highest-ranked, in one picker call. The rest are not dropped: they are ledgered
`deferred` and stand as candidates for the next run, which proposes from them without re-clustering
their sources.

**The pass proposes; it never applies.** It edits no directive and no code. Its writes are exactly
three, and nothing else: tickets the user chose to file, the ledger at
`<data root>/promotions/ledger.md`, and the `**Promoted:**` line of a Notion in a filed cluster. It is
invoked, not scheduled — a scheduled agent proposing rule changes is the larger trust question, and
this command proves its output first.

Every path below is under the data root `arc-init.md`'s "Data paths" resolves — the real one, never
a worktree's `arc_system/data/`, which is a seed skeleton.

## Step 1 — read the buffers

Three buffers, and only these. Handoffs, Chronicon and raw transcripts are out of scope; so is the
Conductor end-of-run report, which is never written to disk — only its review half reaches
`arc-code-review/`.

| Buffer | Files | One observation is |
|---|---|---|
| Notions | `notions/<project>/<YYYY>/<month>/<DD>.md` | a `## notion-<slug>` block, through its `**Promoted:**` line |
| Autogenesis | `autogenesis/<YYYY>/<month>/<DD>.md` | a `- **HH:MM** — ` line, under its `## <project>/<id>` (or `## Ad hoc`) heading |
| Review logs | `arc-code-review/self/<project>/<branch>-<YYYY-MM-DD>.md`, `arc-code-review/peer/<project>/pr-<N>-<YYYY-MM-DD>.md` | a `- 🔴`, `- 🟡` or `- 🔵` line, under its `### HH:MM — <mode>` run heading |

Extract with the shell, one pass per buffer, into a scratchpad file — do not open the files one by
one. A Notion whose `**Promoted:**` already reads `yes` is skipped: it was promoted on its own. A
review finding counts whatever its log's `**Outcome:**` says — a finding fixed in place is still a
miss that was made, and the repetition is the point.

**Normalise** each entry to one observation: `{buffer, key, ticket/run, text}`.

- `text` is the entry verbatim — the citation the proposal will quote.
- `ticket/run` is the identity the threshold counts. Notions: the `**Discovered during:**` id, or
  the Notion's own key when it reads `n/a`. Autogenesis: the section heading's id, or the day file
  plus `HH:MM` under `## Ad hoc`. Self review findings: the ticket id in the branch part of the file
  name (`ARC-\d+` and any `.n` suffix), or the file plus the run heading for an adhoc branch's
  `chore-adhoc-<YYYYMMDD-HHMM>-<date>.md` — `arc-code-review.md` Step 7 replaces the branch's `/`
  with `-`. Peer review findings: the PR, as `peer/<project>/pr-<N>` — a `pr-<N>-<date>.md` file
  name carries no branch or ticket id.
- `key` is the observation's stable address, and the ledger's unit:

  | Buffer | Key |
  |---|---|
  | Notions | `notions/<project>/<YYYY>/<month>/<DD>.md#<notion-slug>` |
  | Autogenesis | `autogenesis/<YYYY>/<month>/<DD>.md#<section heading>@<HH:MM>` |
  | Review logs | `arc-code-review/<self\|peer>/<project>/<file>#<HH:MM>: <finding line without its "- ">` |

**Set aside every observation whose key the ledger already holds.** A filed or dismissed one has a
verdict; re-proposing it is the noise this pass exists to avoid. It is never proposed again, but its ledger entry stays in play
for Step 2: a new observation can still match that entry's cluster. No ledger yet means nothing is set
aside.

**A `deferred` entry's keys are set aside the same way** — its sources are never re-read into
observations and never re-clustered. The entry itself goes to Step 2 whole, as a **standing
candidate**: its statement and `**Sources:**` are the cluster, already formed, and each source line
carries the ticket/run and severity Step 2 ranks on (Step 6). It has no form yet — Step 4 chooses one
when the candidate is proposed. A source line without that annotation, written before it existed,
is the one exception to never re-reading: read that source alone, for its ticket/run and severity.

## Step 2 — cluster, and apply the threshold

Group observations **by meaning**, across all three buffers: a Notion and a review finding describing
the same miss will not match textually, and must still land in one cluster. A shared `file:line` is
supporting evidence, never required.

**The review buffer does not fit one context** — it holds thousands of findings. Slice it by the top
level of each finding's cited path (`electron/`, `src/`, `arc_system/`, everything else), and give
each slice to its own subagent through the `Agent` tool — never `isolation: "worktree"`, which
`CLAUDE.md` forbids in this repo. Each returns its candidate clusters, every member cited verbatim
with its key. Notions and Autogenesis are small enough to cluster in this session. Then merge: two
candidate clusters from different slices that describe the same miss are one cluster.

**The threshold: at least 3 observations, across at least 2 distinct tickets or runs.** A cluster
meeting both is a promotion candidate. Everything else — a lone observation, or a group that misses
either half, matching no ledgered entry — is **isolated**: reported in Step 3 and left alone. It is not ledgered, so it is read
again next run and can still reach the threshold as the buffers grow.

**Match new observations against the ledger's clusters, by meaning, too.** A new observation — even a
single one — describing the miss of a ledgered entry is **recurring**: it carries that entry's verdict,
and it counts toward the threshold together with the entry's `**Sources:**`. Recurring observations
meeting the threshold that way are a candidate like any other; below it they are reported as
recurring, never as isolated.

A new observation matching a **standing candidate** joins it: the candidate's sources and the new
member together are one cluster, ranked as one.

**Rank every candidate** — standing candidates and new clusters together — by, in order:

1. distinct tickets/runs, descending;
2. worst member severity: 🔴 above 🟡 above 🔵. A Notion or Autogenesis member ranks as 🟡;
3. occurrence count, descending.

🔵 findings count toward the threshold like any other observation; severity only breaks ties.

**Re-test the top-ranked candidates against the current codebase** before proposing them, as
`notions.md` "Promote" step 1 requires of a single Notion: a guard, rule or fix already in place that
prevents the miss makes the candidate covered, not a proposal. A covered candidate goes to Step 3
under its own heading and is ledgered `dismissed — covered by <what>`, and the next rank moves up in
its place. Stop when four uncovered candidates remain or the list is exhausted. Those four (or fewer)
are this run's proposals; every candidate below them is **deferred**, untested — it is re-tested when
its rank reaches the top four on a later run.

## Step 3 — report

Before any picker, in this order:

1. **Counts per buffer** — observations read, observations set aside as ledgered, observations left.
2. **Isolated** — the count, and a short list of them by key, so it is visible what was deliberately
   left alone.
3. **Recurring** — each new observation matching a ledgered cluster below the threshold, by key,
   with that cluster's statement and verdict — a miss that recurs after a dismissal is itself worth
   seeing.
4. **Covered** — each covered candidate, with the guard that covers it.
5. **Proposed** — the four (or fewer) top-ranked uncovered candidates, each with its rank, a one-line
   statement of the repeated miss, its occurrence and distinct ticket/run counts, and every member
   quoted verbatim with its key, ledgered sources included. A candidate grown from a ledgered cluster
   names that cluster's verdict.
6. **Deferred** — the count, and one line per deferred candidate: its rank, statement, and counts. No
   member citations; those wait for the run that proposes it.

No proposed candidates → say so in one line, write the covered and deferred verdicts to the ledger if
there are any, and close.

## Step 4 — propose, one picker call per run

Each candidate takes exactly one form, the first that fits:

1. **A guard test** — a vitest test run by `npm test` that fails when the miss recurs. Preferred
   wherever the invariant is mechanically checkable: it makes the mistake impossible rather than
   discouraged, and it does not depend on anything being read. ESLint (`npm run lint`) carries only
   its stock rules, not repo-specific invariants; the guard is the test.
2. **A directive edit** — a constraint the next session loads. Cheaper, and only as good as the
   reading. Name the directive and the section it would change.
3. **A work ticket** — when the fix is real work rather than a rule.

Every form is delivered as a filed ticket naming its form. The pass never writes the test, edits the
directive or does the work.

Raise exactly one `AskUserQuestion` call, one question per proposed candidate — four at most, which
is the tool's own cap and the reason the bound is four. Each question names the candidate and its
form; the options are `File as a ticket` and `Dismiss`, nothing pre-selected or marked recommended.
The harness's free-text row carries anything else — a different form, a reworded statement — and is
honoured before filing. Deferred candidates are not asked about.

## Step 5 — file

A candidate answered `File as a ticket` goes through `mcp__conduit__create_ticket` under
`ticketing-creation.md`, prior-art check included — read that directive before the first filing.
The Detailed Description states the form and quotes every member of the cluster verbatim with its
key; the evidence is the ticket's reason to exist, and it is not summarised away. A `duplicate`
prior-art verdict files nothing: record the cluster as `dismissed — duplicate of <id>`.

**Group a run's filings by target.** Candidates that share a form and would change the same thing —
the same directive, the same kind of check, the same subsystem — are one piece of work, and filing
each as its own Task scatters it across the board. So before the first filing, sort the `File`
answers by target:

Check the ledger first, then this run — the first that fits wins:

- **An earlier run already filed a parent for that target** → file under that parent as a Subtask,
  never a new parent or a standalone Task, however many of this run's candidates share it. Find it
  through the `**Target:**` and `(under <project>/<parent id>)` of the ledger's `filed →` verdicts.
- **Two or more of this run's candidates share one** → file one parent Task first, its bulleted
  `brief-description` naming the rules it groups, then each candidate as a Subtask of it.
- **A candidate alone on its target** → a standalone Task, as above.

The parent is filed first so that each subtask's prior-art check sees it, and every sibling filed
before a subtask will be a hit on that subtask's check. Verdict each sibling `related`, naming the
rule that separates the two; that is expected, not a duplicate. The first two real runs (ARC-0877)
filed five rules as standalone Tasks that all targeted the same pre-landing checks, and those five
had to be closed and refiled under one parent with the run's other three.

## Step 6 — record

**The ledger.** One entry per cluster this run ranked or decided — filed, dismissed, covered or
deferred — in `<data root>/promotions/ledger.md` (the folder is created on the first write):

```
## <YYYY-MM-DD HH:MM> — <one-line statement of the miss>

**Verdict:** filed → <project>/<id> [(under <project>/<parent id>)] | dismissed — <reason> | deferred — rank <n> of <m>
**Form:** guard test | directive edit | work ticket | undecided
**Target:** <the directive, check or subsystem it changes — filed entries only>
**Sources:**
- `<key>` · <ticket/run> · <🔴|🟡|🔵>
```

`**Form:**` reads `undecided` on a deferred entry; no form is chosen until Step 4 proposes it. Each
source line carries the ticket/run Step 1 normalised for it and its severity — a Notion or Autogenesis
source as 🟡 — so a standing candidate can be ranked without re-reading its sources.

A new cluster's entry is appended. A standing candidate's entry is **replaced in place**, never
duplicated: decided this run, its verdict becomes `filed` or `dismissed`; deferred again, its rank is
rewritten; either way, any source that joined it this run is added to its `**Sources:**`.

**A verdict that becomes `filed` gains its `**Target:**` line in the same write**, and — when the
ticket was filed as a subtask — `(under <project>/<parent id>)` on the verdict. That holds for an
appended entry and a replaced one alike: a deferred entry carries neither line, so replacing it in
place is exactly where both go missing (ARC-0897).

A deferred candidate that reached the threshold through a filed or dismissed entry's sources is a new
entry, and it carries that history rather than dropping it: its `**Sources:**` repeats the earlier
entry's source lines beside the new ones, and its verdict reads
`deferred — rank <n> of <m>; recurs after <earlier verdict>`. The earlier entry is left unchanged.

Write the whole new ledger to a temporary file beside it and move it over the old one — never open
the ledger for write in place, which truncates it before the new content exists.

**Check the temporary file before the move:** `node "<CONDUIT_ROOT>/scripts/promote-ledger-check.mjs"
<temp path>`. It exits 1 naming every filed entry that lacks its `**Target:**` line, or a filed subtask
whose verdict lacks `(under …)` — and every entry whose verdict is missing or in none of the three
forms above, every filed id without its `<project>/`, and a ledger with no entries at all, since each
would otherwise pass unchecked. Fix the named entries in the temporary file and re-run; **never move a
failing ledger over the old one.** If the script is not at that path, say so in one line and check the
same two rules by hand before the move.

**The Notions.** Each Notion in a filed cluster gets its `**Promoted:**` line set to
`**Promoted:** yes → <new-ticket-id>`, exactly as `notions.md` "Promote" step 3 specifies — an
exact-string edit of that one line, never a rewrite of the day file. A dismissed or deferred cluster
changes no Notion.

## The close

`close-catalogue.md`'s dispatch rule. A run that filed a ticket lands on entry 3; one that filed
nothing wrote only to the store and the ledger, so Test 2 gates the picker off.
