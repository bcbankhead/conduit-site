---
layout: ../../layouts/Docs.astro
title: Getting started
description: Install Conduit, point it at your repositories, and start your first piece of work.
order: 1
---

Conduit is a desktop app that runs Claude Code sessions for you, one per piece of work, and keeps track of all of them. It does not replace Claude Code: every tab it opens runs the `claude` you already have installed.

## Before you start

- **Claude Code**, installed and signed in. Conduit launches it; it does not ship its own.
- **git**, and your repositories cloned into one folder on your machine.

## 1. Install

Download Conduit from the [download page](/download) and run the installer.

## 2. First launch

The first time Conduit starts, it registers itself with Claude Code in two places, so that any `claude` session started inside a Conduit tab knows how Conduit works:

- a **session-start hook** in your Claude Code settings, which gives each session Conduit's instructions when it begins;
- a **tool server** in your Claude Code configuration, which gives each session the tools it uses to update its ticket — its status, its checklist, its log.

Both are additions. Your existing Claude Code settings are not replaced, and outside a Conduit tab the hook does nothing.

Conduit then offers one more step: adding a short block to your own Claude Code instructions file, so that sessions trust what Conduit tells them. Conduit shows you the exact text and writes nothing until you accept it.

## 3. Point Conduit at your repositories

Open **Settings** and set **Repositories Folder** to the folder that holds your checkouts. Conduit finds each repository there, and opens each piece of work in a copy of the right one.

## 4. File a ticket

A ticket is one piece of work. In a Conduit tab, describe to Claude Code what you want done and ask it to file a ticket. The ticket appears on the [Docket](/docs/docket).

## 5. Plan it, then work it

Hover the ticket on the Docket and use its control:

- **Build Plan** opens a planning session. It reads the ticket and the code, asks you what the code cannot settle, and writes a plan and an acceptance checklist into the ticket once you accept them.
- **Begin Work** opens a new tab in the ticket's own [worktree](/docs/worktrees). The session reads the accepted plan and carries it out, updating the ticket's status as it goes.

When the work is done, the same control offers **Code Review**, then **Land**, which commits the branch and lands it the way your repository is set up to: merged into the main branch, or opened as a pull request.

## Next

- [The Docket](/docs/docket) — reading the board.
- [Tickets and the ARC system](/docs/tickets) — what a ticket holds.
- [Conductor](/docs/conductor) — work too large for one session.
