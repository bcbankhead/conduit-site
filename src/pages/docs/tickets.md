---
layout: ../../layouts/Docs.astro
title: Tickets and the ARC system
description: What a ticket holds, and how sessions keep it up to date as they work.
order: 3
---

A ticket is a tracked unit of work, stored as a Markdown file. The ARC system is the set of conventions — and the tools behind them — that let a Claude Code session read a ticket, act on it, and keep it accurate while it works.

## What a ticket holds

| Section | What it is for |
|---|---|
| Brief and detailed description | What the work is, and why it exists. |
| Plan | Every plan written for the ticket, in order. A plan that was replaced stays on the record beside the one that replaced it. |
| Accepted plan | The one plan in force — what a work session carries out. |
| Acceptance checklist | What "done" means, one criterion per line. Each is judged on its own: done, done with a caveat, or failed. |
| Next action | The single next thing to do. It is current state, so each update replaces the last. |
| Activity log | A dated, append-only history of what happened on the ticket. |

Because a ticket is a plain file, you can read it in any editor, and a session in a fresh tab can pick up exactly where the last one stopped.

## Subtasks

A ticket too large for one session is split into subtasks under a parent. Each subtask is its own ticket, with its own plan and checklist. A parent with subtasks is what [Conductor](/docs/conductor) runs.

## How sessions keep tickets

Every session Conduit starts is given short instruction files, called **directives**, that teach it Conduit's conventions: how to file a ticket, when to change its status, how to judge a checklist, what to check before landing. A directive is read at the moment it is needed, not all at once, so a session's context is spent on the work.

The writes themselves go through Conduit's tools rather than through hand edits. A status change, a checklist judgement or a log entry is made in one place, recorded in the ticket's activity log, and shown on the Docket at once.

## Plans before work

A non-trivial ticket is planned in its own session first. The planning session reads the ticket and the code, asks you the questions the code cannot answer, and writes the plan and its acceptance checklist into the ticket when you accept them. The work session that follows carries out that plan without re-planning it. If the plan turns out to be wrong, the session records what it found, and a large change of course comes back to you to decide — re-plan, split the ticket, or adjust and continue. It does not change course silently.

## Notions

Not every observation deserves a ticket. A **Notion** is a lightweight note captured during work — "we should fix that" — that can be promoted to a real ticket later, after it is checked against the app as it is then.
