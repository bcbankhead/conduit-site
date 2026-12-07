---
layout: ../../layouts/Docs.astro
title: Conductor
description: Running a parent ticket and all of its subtasks, each in its own session and worktree.
order: 5
---

Some work is too large for one session. Conductor runs a parent ticket and every subtask under it: it checks the tickets against the code, settles every open question with you, plans each subtask, then runs them — each in its own tabs, worktree and branch — and lands the result.

![A parent ticket on the Docket, ready to start a Conductor run](/media/conductor.png)

## The phases

A run moves through four phases. Each runs in its own tab and hands off to the next.

**Analyze** — reads the whole tree and checks every claim the tickets make about the code: that a file exists, that a function behaves a certain way, that nothing does something yet. It settles the tree's shape — how the work is split, what depends on what, and how large each piece is. It leaves the questions to Dive.

**Dive** — asks you every question that is still open, each with a recommended answer, and records each answer on the subtask it concerns.

**Plan** — opens one planning session per subtask. Each writes an accepted plan and the list of files that subtask may touch. Planning happens here and nowhere later.

**Orchestrate** — launches the subtasks in dependency order, each into its own worktree on a branch cut from the parent's own branch. It implements nothing itself; it watches the subtasks, brings their questions to you, and reports what it sees.

## What each subtask does

Each subtask Orchestrate launches runs three tabs in turn:

1. **Work** carries out its accepted plan and commits it.
2. **Review** reviews the change in a fresh tab and fixes what it finds.
3. **Land** merges the subtask into the parent's branch and marks it Dev Done, which releases any subtask waiting on it.

A subtask never asks you directly. A question only you can answer is written to its ticket, and Orchestrate brings it to you.

## Finishing the run

When every subtask has landed, the parent's branch carries all of their work. The parent is then reviewed and landed once, as a whole, into your main branch.

## You stay in control

Each phase hands off with your agreement unless you have told Conductor otherwise. Settings let a run move through its phases on its own, accept review findings automatically, or land its branch without asking — each a separate choice.
