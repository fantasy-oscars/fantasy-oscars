# Circuit candidates table

Package: `circuit-candidates-table`. This prescription is based on the
released season screens, `docs/design/app-inventory.md`,
`docs/architecture/brands.md`, and the product decisions confirmed for this
package. There is no design-studio mockup for this screen.

## 1. Scope and intent

Add a read-only Candidates destination to a full awards season. It is a dense,
filterable data table, not a set of candidate pills.

Include the union of:

- candidates currently held or held in the past by a member of this league;
- candidates that match active official nominations in a mapped category of
  one of this league's enabled events.

Do not include candidates solely because another league selected them. Do not
read, return, or display any other league's selections, teams, or members.
Official-only rows are derived for this read and must not be inserted into
`circuit_selection`, which records actual Circuit selections.

Use the existing exact scoring identity: mapped Circuit category, canonical
film TMDB id, and exact person TMDB id for acting. Film candidates have no
performer. A candidate is counted at most once per scoring occasion, even if
multiple mapped ceremony categories nominate it.

## 2. Destination and page frame

- Add a `Candidates` season tile beside the roster and transaction
  destinations, visible under the same season-status rule as those destinations.
- Route: `/leagues/:leagueId/:leagueSlug/seasons/full/:fullSeasonId/candidates`.
- Screen title: `Candidates`; subtitle uses the season and league names.
- Header action: `Back to season`.
- Use the existing `CircuitPageFrame`, `CircuitPageSkeleton`, and
  `CircuitPageError` conventions. The endpoint remains read-only and available
  to viewers already authorized to read this league.

## 3. Table content and points

Use a semantic table with these columns, in this order:

1. Category
2. Film
3. Performer
4. Points
5. Team

Show the current league's current owner in Team using the existing compact
`PlayerName` treatment. If the candidate has no current owner
show `Not held`. Never imply an owner from another league.

Points is the candidate's cumulative score under this league's scoring rules
over resolved scoring occasions to date, whether or not a member held it.
Calculate it with the league's nomination/win base points, category weight,
and enabled event weight, using the existing two-decimal precision. Exclude
future/undated occasions and disabled events. An official candidate not held
at a scoring instant can therefore have candidate points but no member
credited with them.

Activating a Points cell opens an accessible, keyboard-operable popover (not a
hover-only tooltip). Its table lists each ceremony and occasion, the
candidate's points for that occasion, and the league member(s) who actually
received ledger points. If nobody held the candidate at that instant, say so.
Keep candidate points and points credited to members clearly distinct.

## 4. Filters, sorting, and responsive behavior

Place a labelled filter group above the table:

- Category: all or one Circuit category.
- Film or performer: text search.
- Team: all, no current owner, or one current league member.
- Ownership: all, currently held, or not held (formerly or never held).
- Points: all, positive, or zero.
- A clear-filters action appears only when a filter is active.

Allow sorting by category, film, performer, points, and team. Implement the
sortable headers with Mantine-backed controls; default to points descending
and use stable tie-breaks. Preserve non-default search, filters, and sort in
URL search parameters so refresh and back/forward navigation retain the view.

Build the table with Mantine's Table components through the local `@ui`
wrapper, not hand-authored HTML table elements. On phone, stack the Mantine
filter controls and keep all five columns in a labelled, keyboard-scrollable
horizontal table region; do not replace rows with cards or pills. Mark
sortable headers with Mantine-backed controls and the active `aria-sort`
value. Use tabular numerals for points.

## 5. Marginal improvements and states

- Group controls under a concise `Filter candidates` label; give each control
  a visible label and a useful empty/default option.
- Show `No candidates match these filters` with a clear-filters action when
  filters yield no rows; distinguish this from a season with no candidates.
- A zero-point value remains visible and sortable rather than being blank.
- In the score popover, use ceremony and occasion names as text, not icons
  alone; the member name or the no-owner explanation must remain readable
  without colour.

## 6. Components and brand contract

The public app inventory records no existing data table and `@ui` has no Table
or Popover wrapper. Add focused wrappers backed by Mantine under
`apps/web/src/ui/` and export them from its index. All new visible controls
and structure—including the table, sortable headers, filters, and score
popover—must use Mantine-backed components through `@ui`, not custom HTML
elements. Feature code imports only through `@ui`. Keep the wrapper API
compositional and limited to the Mantine pieces this screen needs.

Style the table as plain season data on the page ground: no row cards, fills,
or pill treatment. Use existing theme slots (`text`, `muted`, `page`, `raised`,
`rule`, `ruleStrong`, and `focusRing`) and existing spacing/type tokens. The
popover uses the established raised overlay surface and shadow. Do not add a
brand slot or raw color, radius, or spacing values. Focus, selected-sort, and
row-separator cues must not rely on colour alone.

## 7. Acceptance checks

- The API returns one deduplicated row for every current/former league
  holding and every matching official candidate from enabled events.
- Candidate totals use the league's scoring weights and resolved occasions;
  detail rows identify actual credited members or state that no one scored.
- The read path creates no selections and exposes no other-league data.
- Unauthorized viewers cannot read the endpoint.
- Search, filters, sort, clear, refresh, and browser history work; result rows
  remain a semantic table at desktop, tablet, and phone widths.
- Keyboard users can reach and operate every filter, sort header, and score
  detail; loading, empty, filtered-empty, and error states are distinguishable.
- Test the table and popover across all released brands and both modes, with
  desktop and phone layouts. Run focused API/web tests, visual checks selected
  by the changed files, and `pnpm run ci`.
