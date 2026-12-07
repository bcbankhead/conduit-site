**Summary:** Capture a quick deferred observation as a Notion.

Add a Notion — a lightweight, zero-friction deferred observation ("we
should fix that," a scope-drift note) — capturing it before it evaporates
into conversation history.

Follow `arc_system/directives/notions.md` for all mechanics (path, slug
derivation, entry format, append behavior). This command is the manual
trigger for that directive's "Appending an entry" section:

1. Extract the observation from the conversation: if the user typed
   `arc-notion <description>`, use that description directly; if they just
   typed `arc-notion` (or the bare word appears with no argument), use
   whatever "we should fix that"-shaped observation was just under
   discussion — don't ask them to restate it if it's already clear from
   context.
2. Decide the project segment: the current project by default (per
   `arc-init.md`'s project-tracking rule), `global` only if the observation
   isn't tied to any one repo. Either way the entry lands under `notions/`.
3. Derive a slug and write the entry per `notions.md`'s format and append
   mechanics (create today's `<day>.md` if it doesn't exist yet, otherwise
   append after checking for slug collisions).
4. Confirm back to the user in one line: which slug and file it landed in,
   e.g. `Noted: notion-stale-readme-cleanup → arc_system/data/notions/conduit/2026/july/09.md`.

If the observation is too vague to capture in one to three sentences, ask
the user to clarify in one short question rather than guessing at what they
meant — don't write a Notion that misrepresents the actual observation.
