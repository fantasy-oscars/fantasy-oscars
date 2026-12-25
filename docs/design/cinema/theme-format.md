# Cinema theme document format

One document per Cinema theme. It records every way one theme can differ from another, so a designer can fill it from a mockup or a brief entry and a builder can turn it into a `BrandDefinition` (and, where needed, signature-layer code) without asking questions. Copy `theme-template.md` to start one, follow `fill-guide.md` to fill it, and see `themes/amity.md` for a finished example. `docs/architecture/brands.md`, section "Cinema theme document", maps each item below to the code that renders it.

## Marks

Every item carries one of two marks.

- **Token today**: the contract (`apps/web/src/theme/brands/contract.ts`) has a slot for it. A builder fills the slot in the theme's definition file and nothing else changes. Slots are named here exactly as the contract names them.
- **Needs the signature layer**: no slot exists. The item is rendered by theme-specific code (art, a glyph change, a texture) that the signature layer provides, or it needs a change to the template. The document still records it in full so the layer can be built from it.

A font family that is not yet in `fontCatalog.ts` (or, for the draft room, in `ROOM_WORK_FONTS` or `ROOM_TITLE_FONTS`) does not turn a "token today" item into a signature-layer item. It is a prerequisite recorded under the item's note, and adding a family is its own change with its own measurements.

## Fixed decisions

These hold for every Cinema theme and are not fields.

- **One mode.** A theme has one palette and one mode (`light` or `dark`). The builder fills both modes of the definition with the same palette (docs/architecture/brands.md, "Ids"). There is no second palette to design.
- **Art and motion on Home only.** The signature art and any motion appear on Home. Every other screen gets tokens and at most one small static detail. Nothing animates in the draft room, and the draft room has no art.
- **Accessible name.** The wordmark's accessible name stays "Fantasy Oscars" whatever the letters look like. The wordmark shuffle (a plain click on the wordmark while on `/`) stays unlabelled: no per-theme text, tooltip or announcement.
- **No per-theme footers.** Footers are out of scope.
- **Reduced motion.** Any motion has a static state that is used under `prefers-reduced-motion`.

## Sections

Item ids (for example `W3`) are stable. The brands.md mapping and the fill guide refer to them.

### 1. Identity

| Id  | Item                                                                                | Mark        |
| --- | ----------------------------------------------------------------------------------- | ----------- |
| I1  | Codename (the slug source, as in `films.md`), film and year, collection (`cinema`)  | Token today |
| I2  | Label shown to people (`BRAND_LABELS`), and the `id` slug (appended to `BRAND_IDS`) | Token today |

### 2. Wordmark

The wordmark reads "Fantasy Oscars", two words, in the header (compact) and on the Home hero (hero).

| Id  | Item                                                                                                                                                                                                          | Mark                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| W1  | Face: the family (and stack) in `wordmark.font`, with the poster face it approximates and the licence                                                                                                         | Token today               |
| W2  | Weight, case and letter-spacing: `wordmark.weight`, `wordmark.case`, `wordmark.letterSpacing`                                                                                                                 | Token today               |
| W3  | Two-tone method (`wordmark.twoTone`: `colour`, `colourItalic`, `italic`, `weight`, `stop`) and tone colour (`wordmark.toneColor`: `primary`, `accent`, `gold`; required even when unused)                     | Token today               |
| W4  | Letter changes: any glyph that differs from the face (a redrawn J, a broken or displaced letter, a swapped or extra glyph). List each as letter, position, change. The accessible name stays "Fantasy Oscars" | Needs the signature layer |
| W5  | Compact size: the header wordmark. The template sets it; a theme records "template" or the size it needs (px) and why                                                                                         | Needs the signature layer |
| W6  | Hero size: `home.heroMax` (px, the largest desktop size) and `home.heroFit` (8 to 30, a percentage of the hero's inner width), and `type.heroTracking`                                                        | Token today               |
| W7  | Hero second word: `home.heroTone` as `{ color: wordmark \| accent, style: normal \| italic }`                                                                                                                 | Token today               |

W5 is "token today" only when it says "template".

### 3. Colour

The 15 slots of `colors`, for the one palette. Each row gives the slot, its role, the rule that derives it when the design leaves it out (the fill guide, section "Derive the missing slots", has the arithmetic) and the floor it must meet. All rows are token today. The record has three columns: the value, whether it was given or derived, and the contrast figure.

| Id  | Slot         | Role                                      | Derived when missing                                                               | Floor                                                           |
| --- | ------------ | ----------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1  | `page`       | Root background                           | None. Required                                                                     | None                                                            |
| C2  | `surface`    | Secondary panel, Home hero in `darkPanel` | `page` mixed 4 % toward `text`                                                     | None                                                            |
| C3  | `raised`     | Cards, rails, floating layers             | `page` mixed 7 % toward `text`                                                     | None                                                            |
| C4  | `sunken`     | Chips, hover wells, input fill            | `page` mixed 11 % toward `text`                                                    | At least 1.07:1 against `raised` and against `page`             |
| C5  | `text`       | Body ink                                  | None. Required                                                                     | 4.5 on the four grounds (`page`, `surface`, `raised`, `sunken`) |
| C6  | `muted`      | Meta text                                 | `text` mixed 30 % toward `page`, then less until it passes                         | 4.5 on the four grounds                                         |
| C7  | `faint`      | Decorative only, never text               | `page` mixed 25 % toward `text`                                                    | None                                                            |
| C8  | `rule`       | Decorative hairline                       | `page` mixed 14 % toward `text`                                                    | None                                                            |
| C9  | `ruleStrong` | A boundary that must be seen              | `page` mixed toward `text` by the smallest whole per cent that passes              | 3:1 on the four grounds                                         |
| C10 | `primary`    | Action fill                               | None. Required                                                                     | `onPrimary` on `primary` 4.5                                    |
| C11 | `onPrimary`  | Ink on the action fill                    | Whichever of `text` or `page` has the higher contrast on `primary`                 | 4.5 on `primary`                                                |
| C12 | `accent`     | Highlight ink                             | The design's accent mixed toward `text` by the smallest whole per cent that passes | 4.5 on the four grounds, unless marked fill-only                |
| C13 | `link`       | Link ink                                  | `accent`                                                                           | 4.5 on the four grounds                                         |
| C14 | `linkHover`  | Link hover ink                            | `link` mixed 50 % toward `text`                                                    | 4.5 on the four grounds                                         |
| C15 | `focusRing`  | Focus ring                                | `text`                                                                             | 3:1 on the four grounds                                         |

A fill-only `accent` (the ocean of a hero panel, say) is allowed when the theme's hero uses it as a surface; record it as fill-only and give `link` its own value.

### 4. Typography

| Id  | Item                                                                                                                                                                                                                                                        | Mark        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| T1  | Display: `type.displayFont`, `displayWeight`, `displayCase`, `displayTracking`, `displayWordSpacing`                                                                                                                                                        | Token today |
| T2  | Body: `type.bodyFont`, `bodySize`. Label: `labelFont`, `labelCase`, `labelLetterSpacing`. Numeral: `numeralFont`                                                                                                                                            | Token today |
| T3  | Sizes: `type.h1Size`, `h2Size`, `h3Size`                                                                                                                                                                                                                    | Token today |
| T4  | Home tagline: `type.accentFont`, `accentStyle` (`normal`, `italic`)                                                                                                                                                                                         | Token today |
| T5  | Navigation: `navigation.font`, `case`, `size`, `activeTab` (`pill`, `underline`), `activeColor` (`primary`, `accent`, `text`, `gold`; a pill must use `text`, `primary` or `accent`)                                                                        | Token today |
| T6  | Font files: `fonts.faces` (every weight and style used) and `fonts.preload` (display and body). Families must be in `fontCatalog.ts`                                                                                                                        | Token today |
| T7  | Draft-room fonts: `room.workFont` (a family in `ROOM_WORK_FONTS`) and `room.titleFace` (`work`, `label`, `display`; `display` needs the display family in `ROOM_TITLE_FONTS`). Weights 400, 500, 600 and 700 of the work font are declared in `fonts.faces` | Token today |

### 5. Edges, shadows and surfaces

| Id  | Item                                                                                                                                                                                   | Mark                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| S1  | Radii and shapes: `shape.radiusSm` (0 to 12 px), `radiusMd` (0 to 20 px), `radiusLg` (0 to 28 px), `buttonShape` (`pill`, `rounded`, `square`)                                         | Token today               |
| S2  | Borders and rules: `shape.borderWidth` (`1px` or `2px`), `shape.ruleStyle` (`solid`, `double`)                                                                                         | Token today               |
| S3  | Decorations: `decorations.doubleRules`, `offsetShadow`, `frameBorders`, `greasePencil` (each on or off)                                                                                | Token today               |
| S4  | Shadows: `shadows.card`, `raised`, `overlay`, `hero`, for the one palette. "No shadow" is `0 0 0 0 transparent`. `overlay` is a ring that reaches 3:1 on `page`, `raised` and `sunken` | Token today               |
| S5  | Surface texture: grain, paper, tile or pattern on cards or panels, beyond a flat fill. Record the pattern, scale, opacity and where it applies                                         | Needs the signature layer |
| S6  | Surface effects that the shadow slots cannot write: glow beyond the draft room's `glow` depth, gradients, blur, outlines on type                                                       | Needs the signature layer |

### 6. Signature detail

The brief's third element: maximum meaning, minimum ink. Home only, plus at most one small static detail elsewhere. Nothing in the draft room.

| Id  | Item                                                                                                                                                                                                                 | Mark                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| G1  | Art: what it is, how it is drawn (SVG primitives), size (viewBox and rendered px), colours (palette values or slots), and how it reads at the smallest size                                                          | Needs the signature layer |
| G2  | Placement on Home: where it sits in the hero or page, what it overlaps, how it moves in the phone layout                                                                                                             | Needs the signature layer |
| G3  | Motion on Home: what moves, distance, duration, easing, loop; the static state used under reduced motion. "None" is a valid entry. No motion on any other screen                                                     | Needs the signature layer |
| G4  | Static detail on other screens: at most one small, static, decorative element (for example a rule or a 14 px glyph), where it sits, and that it carries no meaning. "None" is a valid entry. Never in the draft room | Needs the signature layer |

### 7. Page and Home

| Id  | Item                                                                                                                                                                                                                                                                                                                     | Mark                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| P1  | Page background: a flat `colors.page`                                                                                                                                                                                                                                                                                    | Token today               |
| P2  | Page background beyond flat: gradient, pattern, texture or image behind the page. Record kind, colours, opacity                                                                                                                                                                                                          | Needs the signature layer |
| P3  | Home layout: `home.placement` (`column`, `masthead`, `band`), `heroSurface` (`darkPanel`, `accentPanel`, `open`), `heroAlign` (`start`, `center`), `regions` (`cards`, `open`), `ctaSurface` (`card`, `primary`), `ctaPlacement` (`aside`, `hero`), `updateRule` (`none`, `accent`), `asideHeading` (`title`, `eyebrow`) | Token today               |
| P4  | Phone Home: the contract has no phone slots; the phone layout follows from P3 and W6. Record what each of the hero, create-league card and update does at 390 px. Differences the contract cannot express are listed as "needs the signature layer" items under G2                                                       | Token today               |

P4 is "token today" while the phone layout is the contract's own collapse of P3. A phone-only change (a different art crop, a smaller fin) belongs to G2.

### 8. Draft-room levers

The closed lever set of `docs/design/prescriptions/06-draft-room-template.md`, 3.1. A theme chooses exactly these and no more. Components never read a brand id. All rows are token today. L1 to L3, L6, L7, L10 and L11 reuse the items above; record them once, in the cited section, and cross-refer.

| Id  | Lever (prescription 06) | Slot                                                             | Allowed                                                                                                                | Recorded in |
| --- | ----------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------- |
| R1  | L1 Grounds and ink      | `colors.page/raised/sunken/text/muted/rule/ruleStrong/focusRing` | Existing floors                                                                                                        | C1 to C15   |
| R2  | L2 Action colour        | `colors.primary/onPrimary`                                       | On-primary on primary at 4.5                                                                                           | C10, C11    |
| R3  | L3 Corner radii         | `shape.radiusSm`, `radiusMd`, `radiusLg`, `buttonShape`          | 0 to 12, 0 to 20, 0 to 28 px; enum                                                                                     | S1          |
| R4  | L4 Card edge            | `room.edge.ring`                                                 | 0, 1, 2 or 3 px                                                                                                        | Here        |
| R5  |                         | `room.edge.ringColor`                                            | `rule`, `ruleStrong` or `text`                                                                                         | Here        |
| R6  |                         | `room.edge.drop`                                                 | Integer 0 to 6 px, only when `ring` is at least 1                                                                      | Here        |
| R7  |                         | `room.edge.depth`                                                | `none`, `soft` or `glow`                                                                                               | Here        |
| R8  | L5 Tab edge             | `room.tabEdge`                                                   | `flat`, `keyline`, `double`, `ring`, `drop` or `lift`. For `ring` and `drop`, record the per-tone edge check (06, 4.4) | Here        |
| R9  | L6 Hairline weight      | `shape.borderWidth`                                              | `1px` or `2px`                                                                                                         | S2          |
| R10 | L7 Header rule          | `shape.ruleStyle`, `decorations.doubleRules`, `frameBorders`     | Existing enums                                                                                                         | S2, S3      |
| R11 | L8 Working font         | `room.workFont`                                                  | A family in `ROOM_WORK_FONTS`                                                                                          | T7          |
| R12 | L9 Title voice          | `room.titleFace`                                                 | `work`, `label` or `display` (`display` needs the family in `ROOM_TITLE_FONTS`)                                        | T7          |
| R13 | L10 Label case          | `type.labelCase`                                                 | Existing enum                                                                                                          | T2          |
| R14 | L11 Score numeral       | `type.numeralFont`                                               | Existing slot; one site only (the roster card's score)                                                                 | T2          |

The draft room's other behaviour is fixed by the template (06, 3.2): spacing, pill size, small type sizes, states, win gold, icons and motion. A theme record has nothing to say about them. In particular the theme document records no draft-room art and no draft-room motion.

### 9. Classification, checks and curation

| Id  | Item                                                                                                                                                                                                                         | Mark        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Light or dark: the theme's one mode, as it enters `BRAND_CATALOG` (`modes`). Decided by `page`: dark when its relative luminance is under 0.18, else light. A mode that is neither names its nearest base                    | Token today |
| M2  | Contrast results: every figure in the fill guide's checklist, computed from the final slot values, with a pass or fail against its floor. No failing row ships                                                               | Token today |
| M3  | IP notes: what is original, what is a free-font substitute, licences (fonts: SIL Open Font License or other), what must not be reproduced (logos, poster art, character likenesses), and any item that needs a rights review | Token today |
| M4  | Curation tier: S-tier, A-tier, B-tier, Probation or Rejected, from `brief.md` section 2, with the brief status line copied                                                                                                   | Token today |
| M5  | Rationale: in a few sentences, why the wordmark, palette and signature detail identify the film, which two elements carry it (two-element rule), and what was left out and why                                               | Token today |

M2 to M5 are documentation. They have no render target; "token today" here means the document needs nothing from the signature layer.
