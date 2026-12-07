**Summary:** Propose new Docket work groups from tag overlap.

Proposes a full replacement of Docket's real work groups, driven by tag-overlap-weighted
clustering (ARC-0109) — never silently destructive: always presents the proposal against
the current real groups first, and only actually changes anything once the user picks
accept.

## Step 1 — Propose

Call `mcp__conduit__propose_clusters` (no arguments). It returns:

- `current` — every real Docket work group today, each with its own ticket/subtask tree.
- `proposed.clusters` — `{name, memberIds}[]`, the new clustering this pass would produce
  if accepted. `memberIds` are `taskKey`-composite ids (`project::id`).
- `proposed.ungroupedIds` — tickets that didn't cluster with anything this pass (no
  qualifying shared-tag edge to any other ticket) — these stay ungrouped either way, never
  become single-ticket "groups."
- `tickets` — the raw eligible-ticket list (`id`, `project`, `taskId`, `title`, `tags`), for
  resolving `memberIds`/`ungroupedIds` back to real titles.

If `propose_clusters` fails because Conduit isn't running, say so plainly and stop —
don't retry, don't fall back to reading ticket files directly.

## Step 2 — Present the diff

Show the current groups and the proposed groups as two separate markdown tables, using
each ticket's id (e.g. `ARC-0109`, not its title) — not side by side prose, and not one
line per ticket. Ids are shorter and fixed-width, so the tables stay easy to read and
resize; titles are still available via `tickets` if the user asks about a specific ticket.
Each table has two columns, `Group` and `Tickets`: one row per group, with that group's
member ids joined into a single cell (semicolon-separated). For the current table, flatten
each group's ticket/subtask tree into its row's `Tickets` cell the same way — no nested
sub-tables. Show `ungroupedIds` as its own small "would stay ungrouped" list underneath the
proposed table, only if non-empty.

If `proposed.clusters` is empty, say so plainly (nothing scored above the clustering
threshold this pass) rather than presenting an empty diff as if it were a real proposal.

## Step 3 — Accept or decline

Ask directly (Vector 17 — a picker, not prose to skim past):

> "Apply this clustering? This replaces every current work group with the ones shown
> above — not a partial merge."
> - Accept — dissolve current groups, create the proposed ones
> - Decline — leave every current group exactly as-is

**Accept**: call `mcp__conduit__apply_clustering` with `clusters` set to exactly the
`proposed.clusters` array Step 1 returned (not hand-edited, not re-derived) — the tool
itself does no confirmation of its own, so this call is the real point of no return. Report
the created groups back to the user from the tool's response.

**Decline**: change nothing. Don't call `apply_clustering` at all.
