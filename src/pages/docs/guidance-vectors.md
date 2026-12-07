---
layout: ../../layouts/Docs.astro
title: Guidance vectors
description: The working rules and tone Conduit gives every session, so they do not drift between sessions.
order: 6
---

A **guidance vector** is what Conduit places in every session's system prompt. It is made of two parts:

- a **core** file — a numbered list of working rules for the session;
- a **tone** file — how the session should speak to you.

Each numbered rule is called a **vector**, as in "vector 6". Because the text is placed in the system prompt itself, every session has the same rules, word for word, from its first message. Nothing has to be re-read or remembered.

## What the rules cover

The core rules are working habits, the kind a careful engineer follows without being asked. Among them:

- **Read the ticket first**, and ask before writing code on anything non-trivial.
- **Plan before non-trivial work**, and record the plan on the ticket.
- **Record a test baseline** before changing anything, so a failure that was already there is not mistaken for a new one.
- **Trace before fixing** a bug: read the real code path rather than guessing.
- **Say plainly what could not be verified**, instead of ticking it off on inspection alone.
- **Name scope creep** when work drifts beyond the ticket, and ask whether it belongs in a new ticket.
- **Keep commits coherent**, with messages that say why, not just what.

## Tone and verbosity

The tone file sets the session's voice, and a verbosity setting sets how much it says between pieces of work — from minimal, which reports results and little else, to fuller explanations. Tone changes only how a session talks to you. It never changes the text of a ticket, a commit message or anything else Conduit specifies exactly.

## Choosing yours

Conduit ships with a default core and a choice of tones. Pick them in **Settings**; they apply to the sessions Conduit starts from then on.
