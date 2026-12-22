# Ticket Format Standard

## TL;DR

- The backlog lives in Foreman, which syncs every open item to a public GitHub issue.
- A ticket is ready when it can run from the queue to a reviewed change without anyone answering a question.
- Every ready ticket has a specific imperative title and the six spec sections below.

## Title

Name the change in a few words, imperative and specific: "Add a light and dark filter to Appearance", not
"Theme modes". Cinema themes are named by codename. The film list (`docs/design/cinema/films.md`) maps codenames
to films.

## Spec sections

- **outcome**: what is true when the ticket is done, from the user's point of view. One or two sentences.
- **scope**: what may change, as paths or areas that exist (or a new file in a folder that exists), and what must
  not.
- **constraints**: rules the change keeps: libraries, behaviour that must not change, the standards in
  `docs/standards/` and the layering in `docs/architecture/atomization.md` where they apply.
- **acceptanceCriteria**: checkable statements, one per line, each decidable by a test, a command or an
  inspection ("`pnpm run ci` passes", "the filter persists across a reload"). Never "works well".
- **dependencies**: tickets (by number) or facts this one relies on; empty when none.
- **decisions**: decisions already made, with the choice and a short reason, so no one asks again. If something is
  unclear, decide it here or split it into its own ticket. A ticket never leaves a question open.

## Size and hierarchy

- One ticket is one reviewable change: a few files, one concern.
- A larger outcome is a parent ticket with ready child tickets. Children run first and merge into the parent's
  integration branch; the parent then only combines and checks their results, so its spec says what the combination
  must achieve. The parent's pull request is merged when the owner decides.
- Only the direct parent's branch counts: a grandchild merges into its own parent's branch, not its grandparent's.
  Prefer two levels.

## What to leave out

- Step-by-step instructions, which steps to run or who does them; the work is planned from the spec.
- Questions, and several unrelated changes in one ticket.
- Anything that should not be public: secrets, private data, and wording that would not belong in a commit message.
