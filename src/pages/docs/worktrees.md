---
layout: ../../layouts/Docs.astro
title: Worktrees
description: Why every ticket gets its own copy of your repository, and how Conduit manages it.
order: 4
---

Several Claude Code sessions editing the same checkout will edit the same files. Conduit avoids that by giving each ticket its own **git worktree**: a separate working copy of the repository, on its own branch, sharing the same history.

## What Begin Work does

When you click **Begin Work**, Conduit:

1. creates a worktree for the ticket, in a folder named for the ticket beside your repositories;
2. cuts a branch for it, named for the kind of work and the ticket — for example `feat/<ticket>-short-description`;
3. opens a tab standing in that worktree, and starts the session there.

If the ticket already has a worktree, Conduit opens the tab there instead of making a second one.

## Where a new branch starts

**Settings → Worktree base** decides what a new branch is cut from:

- **Latest from origin** fetches your remote first, then branches from its default branch. If the remote cannot be reached it uses the last copy it fetched, and tells you so.
- **Current checkout** branches from whatever your main checkout has now, without fetching — useful offline, or to build on local commits not yet pushed.

## Knowing where a tab is standing

Each tab's status bar shows the folder its shell is in, and marks a worktree as one. Conduit learns this from the shell itself, so the badge stays right after you `cd` somewhere else. If two tabs are working in the same checkout, Conduit warns you.

## Landing and cleaning up

When the work is reviewed, **Land** commits the branch and lands it the way your repository is set up to — merged into the main branch locally, or opened as a pull request. Once the work has landed, Conduit can remove the worktree and its branch for you.

## Turning it off

Worktrees are on by default. The setting **Begin Work opens the ticket in its own git worktree** turns them off, and work then happens in your main checkout.
