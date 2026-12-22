# Fantasy OSCARS Feedback Tracker — Current Design State

**Status:** Product requirements substantially defined; development-lifecycle integration unresolved.  
**Purpose:** Portable handoff of the decisions and open questions reached so far. This records the current state, not a claim that implementation has begun.

## 1. Product and access

- One application-wide feedback forum for Fantasy OSCARS.
- Anyone, including logged-out visitors, can view submissions.
- Authenticated users can submit, comment, and vote.
- Contributions are attributed to the app username, linked to the user's public profile where one exists.
- Users can edit their own original submissions; retain edit history.
- A submission may optionally identify an affected application area.
- No separate boards by application area.

## 2. Submissions and rich content

- Required fields: title, description, category.
- New submissions are published immediately; there is no pre-publication review queue.
- Rich text: bold, italic, lists, hyperlinks, inline code, and code blocks.
- No tables, arbitrary HTML, custom fonts/colors, or elaborate layout controls.
- Screenshots supported in v1, with multiple images, inline previews, and full-size viewing.
- Candidate implementation: Tiptap for rich text and Mantine Dropzone for uploads.
- Comment attachments were proposed but not decided.
- No mandatory severity, browser, or reproduction fields.

## 3. Categories and taxonomy

Categories are moderator-managed data, not a hardcoded enum.

Moderators should be able to create, rename, reorder, and deactivate categories; category merging was discussed but its exact behavior remains unspecified.

- New categories become available immediately.
- Historical submissions retain their category when a category is renamed.
- Deactivated categories remain visible on historical submissions but cannot be selected for new submissions.
- “Other” is an ordinary category, not special system behavior.
- Categories describe what a submission is; statuses describe its lifecycle.

## 4. Voting

- Upvotes only; one vote per user per submission.
- Votes can be changed or withdrawn at any time; no vote budget.
- Logged-out visitors cannot vote.
- Public vote totals.
- Votes inform prioritization but do not automatically commit an item to implementation.
- No internal High/Normal/Low priority field.
- On duplicate merge, votes transfer to the canonical submission while original vote records are retained for audit.

## 5. Lifecycle statuses

1. **Open** — newly published; awaiting initial moderator review.
2. **Under consideration** — moderator has reviewed it and considers it legitimate/worth tracking.
3. **Planned** — an intention to address it has been established.
4. **In progress** — work has begun.
5. **Completed** — addressed/implemented.
6. **Declined** — explicitly decided against.
7. **Duplicate** — merged into a canonical submission.

Rules:

- New submissions start as Open.
- Following initial review, a submission can move to Under consideration.
- Only moderators change status.
- Every status change creates a timeline event; an explanatory comment is optional.
- Moderation visibility state is separate from lifecycle status. Hiding content should not require changing its public lifecycle status.

## 6. Discussion and activity timeline

- Flat chronological discussion; no nested replies.
- Comments and system events appear in one chronological activity timeline.
- System events are visually distinct and attributed to the responsible user or process.
- Events include status/category changes and moderation actions.
- An append-only activity-event table associated with each submission was proposed, but is not a confirmed schema.
- Submissions, comments, and votes otherwise remain ordinary relational records.

## 7. Moderation

Moderators can recategorize submissions, change lifecycle status, hide/restore/remove content, manage categories, and identify/consolidate duplicates.

Three distinct content actions were accepted for the current design:

- **Hide:** Temporarily or indefinitely remove content from public view while retaining its record and history.
- **Redact/edit:** Remove problematic material while preserving the legitimate submission.
- **Delete:** Exceptional permanent removal, such as spam or abuse, with safeguards and an audit record.

Examples discussed:

- Hide: personal information, accidentally disclosed screenshot content, abusive language in an otherwise valid report, off-topic non-spam, or a disputed defamatory allegation.
- Delete: obvious spam/advertising, malicious links or harmful uploads, automated junk, or content with no legitimate value.

Still open:

- Exact visibility of hidden content to its author and other users.
- Whether/how authors are notified and given an explanation.
- Comment edit/delete permissions and policy.
- Exact safeguards and retention behavior for permanent deletion.

Moderation permission is separate from the application's admin role:

- Only admins appoint or revoke moderators.
- Moderators cannot appoint other moderators or elevate their own privileges.
- Every moderation action retains an internal record of who performed it.

## 8. Duplicate handling

A duplicate is a true merge, not merely a status change.

- A moderator identifies the canonical submission.
- Votes transfer to the canonical submission; original vote records remain for audit.
- Comments and activity history from the duplicate are preserved in the canonical submission's timeline.
- The original remains identifiable as a merged record and links to the canonical submission.
- Subsequent visits redirect to, or prominently identify, the canonical submission.
- Original authors and contributors remain attributed.

Exact mechanics for preserving event order and representing the merge in the timeline still need implementation design.

## 9. Discovery and views

Public discovery should include search, filtering by category and status, and sorting by most votes, newest, and recently active.

Authenticated users should also have a dedicated **My submissions** view.

## 10. Notifications

- In-app notifications only for v1; no email notifications.
- Users automatically subscribe to a submission when they participate in its discussion.
- Users can mute individual submissions.

Agreed notification cases:

- Someone comments on your submission.
- A moderator changes the status of your submission.
- Someone comments on a submission you have commented on.
- Your submission is merged into another.

Whether existing application notification infrastructure can be reused has not been established.

## 11. Identity and audit

- Show the user's app username and link to the public profile where one exists.
- Retain an internal record of who performed every moderation action.
- Retain edit history for original submissions.
- Comment edit/delete policy remains unresolved.

## 12. Development lifecycle and backlog integration

This is the principal unresolved architectural area.

Agreed direction:

- Any feedback submission may become development work, but not every submission will.
- A feedback submission can relate to zero, one, or multiple development tasks.
- The feedback tracker remains the public/community record.
- Development tasks live in the project's single backlog, Foreman. There is no second, independently maintained development backlog.

What Foreman provides (December 2026):

- Foreman runs locally on the owner's machine. Its database is the authoritative store for backlog items.
- Each open item syncs to an issue on the public GitHub repository; the issue number is the item's number. Edits on either side sync, and conflicts are resolved by the owner.
- The deployed app cannot reach Foreman directly; GitHub is the only shared surface.

Not yet decided:

- How feedback-to-task relationships are stored and displayed.
- Whether a task can relate to multiple feedback submissions.
- Who creates the task when a submission is planned, and how.
- How task progress flows back to the tracker, and how it maps to Planned, In progress and Completed.

## 13. Research and implementation direction

### Existing platforms reviewed

#### Quackback

- Project: <https://github.com/QuackbackIO/quackback>
- Website: <https://quackback.io/>
- AGPL-3.0; TypeScript/React/Postgres; self-hostable.
- Includes feedback boards, voting, discussion, roadmap, changelogs, support tickets, and widget.
- API/webhooks and OIDC/JWT identity integration.
- Stack overlap, but its TanStack Start/Drizzle/Tailwind/shadcn approach differs from this app's Vite/Mantine stack.
- Not a drop-in fit for the desired lifecycle, flat unified timeline, moderation model, or subscription behavior.
- AGPL implications and separate deployment/storage requirements would need consideration.

#### Fider

- Project: <https://github.com/getfider/fider>
- Documentation: <https://docs.fider.io/>
- AGPL-3.0; Go/Postgres with TypeScript frontend; mature and Docker-based.
- Supports public feedback, votes, comments, tags, statuses, duplicates, REST API/webhooks, OAuth, and external identity references.
- Its fixed statuses do not include Under consideration; its tags do not directly match required single-category behavior.
- Threaded replies and separate activity presentation differ from the desired flat unified timeline.
- Moderation actions and notification model do not map cleanly to the desired behavior.
- API capabilities are useful, but substantial customization would be required.

### Current recommendation

Build the feedback tracker as a native Fantasy OSCARS application module using the existing React/Mantine stack, rather than adopting Quackback or Fider as-is.

Candidate building blocks:

- Mantine components for timeline, badges, menus, modals, avatars, notifications, forms, and administration.
- Tiptap for rich-text editing.
- `@mantine/dropzone` for screenshot uploads.

Voting, comments, categories, statuses, moderation, duplicate merging, subscriptions, notifications, and revision history would be implemented natively.

This is a design recommendation, not an implementation decision backed by a completed technical specification. Detailed database schema, API design, authorization matrix, upload/storage policy, and UI wireframes have not yet been completed.

## 14. Next step

Settle the backlog integration (section 12) and the items in section 15, then write the technical design: schema, API, authorization matrix, upload and storage policy, and notification delivery.

## 15. Explicitly unresolved / not specified

- Comment edit/delete permissions.
- Comment attachments.
- Hidden-content visibility and author notification details.
- Permanent-deletion safeguards and exact retention/audit mechanics.
- Category merge semantics.
- Full database schema and API contracts.
- Detailed notification infrastructure and delivery behavior.
- Feedback-to-development-task relationship model and synchronization.
- Backlog integration (section 12).
- Final UI layouts and interaction specifications.
- Implementation sequencing, estimates, and deployment plan.

---

**Note:** The product design is well advanced but not implementation-ready. Build on these decisions rather than restarting the requirements discussion.
