# <Codename> (<Film>, <Year>)

Copy this file to `themes/<slug>.md` and fill every field. Delete the instruction lines. Item ids and marks are defined in `theme-format.md`; the steps are in `fill-guide.md`. Write "none" or "template" where an item has no value; never leave a field blank. Mark each value `given` (from the mockup or brief) or `derived` (by a rule in the fill guide).

## 1. Identity

- I1 Codename / film / year / collection: <codename> / <film> / <year> / cinema
- I2 `id` slug / label shown: <slug> / <label>

## 2. Wordmark

- W1 Face (`wordmark.font`), poster face approximated, licence:
- W2 Weight / case / letter-spacing:
- W3 Two-tone (`twoTone`) / `toneColor`:
- W4 Letter changes (letter, position, change; or none):
- W5 Compact size (template, or px and why):
- W6 Hero `heroMax` / `heroFit` / `heroTracking`:
- W7 `heroTone` (`color`, `style`):

## 3. Colour

Mode: <light or dark> (one palette; both modes of the definition take it).

| Id  | Slot         | Value | Given or derived | Contrast (against, ratio) |
| --- | ------------ | ----- | ---------------- | ------------------------- |
| C1  | `page`       |       |                  |                           |
| C2  | `surface`    |       |                  |                           |
| C3  | `raised`     |       |                  |                           |
| C4  | `sunken`     |       |                  |                           |
| C5  | `text`       |       |                  |                           |
| C6  | `muted`      |       |                  |                           |
| C7  | `faint`      |       |                  |                           |
| C8  | `rule`       |       |                  |                           |
| C9  | `ruleStrong` |       |                  |                           |
| C10 | `primary`    |       |                  |                           |
| C11 | `onPrimary`  |       |                  |                           |
| C12 | `accent`     |       |                  |                           |
| C13 | `link`       |       |                  |                           |
| C14 | `linkHover`  |       |                  |                           |
| C15 | `focusRing`  |       |                  |                           |

## 4. Typography

- T1 Display: font / weight / case / tracking / word-spacing:
- T2 Body font and size; label font / case / letter-spacing; numeral font:
- T3 `h1Size` / `h2Size` / `h3Size`:
- T4 Tagline `accentFont` / `accentStyle`:
- T5 Navigation: font / case / size / `activeTab` / `activeColor`:
- T6 Font files (`fonts.faces`, `fonts.preload`); families not yet in `fontCatalog.ts`:
- T7 Draft room: `workFont` / `titleFace`:

## 5. Edges, shadows and surfaces

- S1 `radiusSm` / `radiusMd` / `radiusLg` / `buttonShape`:
- S2 `borderWidth` / `ruleStyle`:
- S3 Decorations on: (`doubleRules`, `offsetShadow`, `frameBorders`, `greasePencil`)
- S4 Shadows: `card` / `raised` / `overlay` / `hero`:
- S5 Surface texture (or none):
- S6 Surface effects (or none):

## 6. Signature detail

- G1 Art (what, SVG primitives, viewBox and rendered size, colours):
- G2 Placement on Home (desktop, phone):
- G3 Motion on Home (what, distance, duration, easing; reduced-motion state; or none):
- G4 Static detail on other screens (or none):

## 7. Page and Home

- P1 Page background (`page`):
- P2 Page background beyond flat (or none):
- P3 Home: `placement` / `heroSurface` / `heroAlign` / `regions` / `ctaSurface` / `ctaPlacement` / `updateRule` / `asideHeading`:
- P4 Phone Home (hero, create-league card, update at 390 px):

## 8. Draft room

| Id  | Lever                                                    | Value         |
| --- | -------------------------------------------------------- | ------------- |
| R1  | Grounds and ink                                          | see section 3 |
| R2  | Action colour                                            | see section 3 |
| R3  | Corner radii                                             | see S1        |
| R4  | `edge.ring`                                              |               |
| R5  | `edge.ringColor`                                         |               |
| R6  | `edge.drop`                                              |               |
| R7  | `edge.depth`                                             |               |
| R8  | `tabEdge` (and per-tone edge check for `ring` or `drop`) |               |
| R9  | Hairline weight                                          | see S2        |
| R10 | Header rule                                              | see S2 and S3 |
| R11 | `workFont`                                               | see T7        |
| R12 | `titleFace`                                              | see T7        |
| R13 | Label case                                               | see T2        |
| R14 | Score numeral                                            | see T2        |

Nothing animates in the draft room and it has no art.

## 9. Classification, checks and curation

- M1 Mode (dark if `page` luminance is under 0.18) and luminance:
- M2 Contrast results: the table from the fill guide checklist, all rows passing.
- M3 IP notes:
- M4 Curation tier and brief status line:
- M5 Rationale:
