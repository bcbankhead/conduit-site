---
layout: ../../layouts/Docs.astro
title: The Docket
description: The panel that lists your tickets and shows, live, what every session is doing.
order: 2
---

The Docket is the panel that lists your tickets as a vertical stack of fingers. It is the one place that answers "what is every session doing right now?"

![The Docket in Conduit, listing tickets with their status](/media/docket.png)

## Fingers and fingerprints

Two words that are easy to mix up:

- A **finger** is one ticket's row on the Docket: its status colour, its type, its title.
- A **fingerprint** is what appears when you hover a finger: the ticket's summary, why it is blocked if it is, what it depends on, its next action, and the control that starts its next step.

A finger is the row; its fingerprint is what you get on hover.

## Live status

Sessions do not wait for you to update the board. A session running in a Conduit tab changes its own ticket's status through Conduit's tools as it works, and the Docket shows the change at once.

| Status | Meaning |
|---|---|
| To Do | Filed, not started. |
| Planning | A planning session is open on it. |
| Active | A session is working on it. |
| Blocked | It cannot go on; the reason is on the ticket. |
| On Hold | Deliberately paused. |
| Dev Done | Implemented and verified by the session. |
| Complete | Accepted by you. A session never marks its own work complete. |
| Closed | Finished without being completed. |

Every status change is also written to the **Chronicon**, Conduit's day-by-day activity log, so you can see what happened on any day, grouped by ticket.

## The work control

Each fingerprint carries one control, and it names the next step for that ticket: **Build Plan** for a ticket with no plan, **Begin Work** for one with an accepted plan, **Code Review** once the work is done, **Land** once it is reviewed. If a session was interrupted, the control offers to resume it from where it stopped — **Resume Work**, **Resume Plan** — rather than starting over.

## Work groups

Tickets that belong together can be grouped on the Docket, so related work sits in one place.
