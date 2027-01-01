# Amity (Jaws, 1975)

Worked example of `theme-template.md`, filled by `fill-guide.md`. Source: the Jaws entry in `brief.md` (label "Amity"). The design mockup is kept outside the repository, so values the brief does not give are derived by the guide's rules, and the choices the brief leaves open (hero placement, art size, motion) are marked as proposals. Marks are defined in `theme-format.md`.

## 1. Identity

- I1 Codename / film / year / collection: Amity / Jaws / 1975 / cinema
- I2 `id` slug / label shown: `amity` / "Amity"

## 2. Wordmark

- W1 Face (`wordmark.font`): Anton, with a condensed sans fallback stack. Approximates the tall condensed poster capitals. Licence: SIL Open Font License 1.1. Not yet in `fontCatalog.ts` (see T6). Token today.
- W2 Weight / case / letter-spacing: `400` (Anton ships one weight) / `uppercase` / `0.02em`. Token today.
- W3 Two-tone (`twoTone`) / `toneColor`: `colour` / `accent`. "Oscars" is set in the accent ink, `#8eafbb`. Red (`primary`) is not used: it reaches only 2.40:1 on the page, and the wordmark is text. Token today.
- W4 Letter changes: both S glyphs ("Fantasy", "Oscars"), the lower terminal cut to a sharp point instead of the face's blunt terminal, echoing the brief's "carefully adjusted J and S". The accessible name stays "Fantasy Oscars". Proposal, to confirm against the mockup. Needs the signature layer.
- W5 Compact size: template. Token today.
- W6 Hero `heroMax` / `heroFit` / `heroTracking`: `140px` / `22` / `0.02em`. A tall condensed face fills the hero width at a high percentage. Token today.
- W7 `heroTone`: `{ color: wordmark, style: normal }`: the hero's second word keeps the header wordmark's tone. Token today.

## 3. Colour

Mode: dark. One palette; `modes.light` and `modes.dark` of the definition both take it. Design colours from the brief: navy `#092B43` (`page`), white `#F3F1E9` (`text`), muted red `#B92B34` (`primary`), ocean blue `#07577F` (the accent's design colour, and the signature art's water).

| Id  | Slot         | Value     | Given or derived                                                                                                             | Contrast (against, ratio)                                             |
| --- | ------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| C1  | `page`       | `#092b43` | Given (navy)                                                                                                                 | Luminance 0.0219                                                      |
| C2  | `surface`    | `#12334a` | Derived: `mix(page, text, 0.04)`                                                                                             | `text` 11.62, `muted` 6.35                                            |
| C3  | `raised`     | `#19394f` | Derived: `mix(page, text, 0.07)`                                                                                             | `text` 10.68, `muted` 5.84                                            |
| C4  | `sunken`     | `#234155` | Derived: `mix(page, text, 0.11)`                                                                                             | `text` 9.48, `muted` 5.18; 1.13 against `raised`, 1.36 against `page` |
| C5  | `text`       | `#f3f1e9` | Given (white)                                                                                                                | `page` 12.91, `surface` 11.62, `raised` 10.68, `sunken` 9.48          |
| C6  | `muted`      | `#adb6b7` | Derived: `mix(text, page, 0.30)`, passes first time                                                                          | `page` 7.06, `surface` 6.35, `raised` 5.84, `sunken` 5.18             |
| C7  | `faint`      | `#445d6d` | Derived: `mix(page, text, 0.25)`. Decorative only                                                                            | `page` 2.11 (information)                                             |
| C8  | `rule`       | `#2a475a` | Derived: `mix(page, text, 0.14)`. Decorative                                                                                 | `page` 1.49 (information)                                             |
| C9  | `ruleStrong` | `#7c8c94` | Derived: `mix(page, text, 0.49)`, the first `t` that reaches 3:1                                                             | `page` 4.20, `surface` 3.78, `raised` 3.47, `sunken` 3.08             |
| C10 | `primary`    | `#b92b34` | Given (muted red)                                                                                                            | `page` 2.40 (fill only)                                               |
| C11 | `onPrimary`  | `#f3f1e9` | Derived: `text` beats `page` on the red                                                                                      | `primary` 5.37                                                        |
| C12 | `accent`     | `#8eafbb` | Derived: the ocean `#07577f` fails (1.86 on `page`), so `mix(ocean, text, 0.57)`, the first `t` that reaches 4.5 on all four | `page` 6.26, `surface` 5.63, `raised` 5.17, `sunken` 4.59             |
| C13 | `link`       | `#8eafbb` | Derived: `accent`                                                                                                            | As C12                                                                |
| C14 | `linkHover`  | `#c1d0d2` | Derived: `mix(link, text, 0.5)`                                                                                              | `page` 9.19; higher than C13 on every ground, so at least 4.59        |
| C15 | `focusRing`  | `#f3f1e9` | Derived: `text`                                                                                                              | As C5, at least 9.48                                                  |

## 4. Typography

- T1 Display: Anton / `400` / `uppercase` / tracking `0.02em` / word-spacing `normal`. Token today.
- T2 Body Inter, `14px`. Label Inter, `uppercase`, letter-spacing `0.12em`. Numeral Anton. Token today.
- T3 `h1Size` / `h2Size` / `h3Size`: `44px` / `34px` / `24px`. Token today.
- T4 Tagline: Inter / `normal`. Token today.
- T5 Navigation: Anton / `uppercase` / `20px` / `underline` / `text`. Token today.
- T6 Font files: Anton 400; Inter 400, 500, 600, 700 (the work font's weights 400 to 700). Preload: display Anton 400, body Inter 400. Anton is not in `fontCatalog.ts`: adding `@fontsource/anton` and one catalog line is a prerequisite change before the definition compiles. Token today.
- T7 Draft room: `workFont` Inter (in `ROOM_WORK_FONTS`) / `titleFace` `label` (Anton is not in `ROOM_TITLE_FONTS`, so `display` is not allowed). Token today.

## 5. Edges, shadows and surfaces

- S1 `radiusSm` / `radiusMd` / `radiusLg` / `buttonShape`: `0` / `0` / `0` / `square`: "sharp edges". Token today.
- S2 `borderWidth` / `ruleStyle`: `1px` / `solid`. Token today.
- S3 Decorations on: none. Token today.
- S4 Shadows (all hairline rings, no depth). Token today:
  - `card`: `0 0 0 1px #2a475a`
  - `raised`: `0 0 0 1px #7c8c94`
  - `overlay`: `0 0 0 1px #7c8c94` (3:1 on `page`, `raised` and `sunken`: 4.20, 3.47, 3.08)
  - `hero`: `0 0 0 1px #7c8c94` (the band edge)
- S5 Surface texture: none. Needs the signature layer, unused.
- S6 Surface effects: none. Needs the signature layer, unused. (The brief's "occasional rounded details" is declined: all radii are `0`.)

## 6. Signature detail

- G1 Art: a dorsal fin breaking a horizontal waterline. SVG, one `viewBox="0 0 160 56"`, drawn at 160 by 56 px on desktop. Two shapes: a 1 px line across the full width (`#07577f`, the ocean) and a fin path (one curved leading edge, a straighter trailing edge, flat base) filled `#f3f1e9`, its base on the line. The fin is a generic shape; no shark, swimmer or poster composition. Reads at 40 px wide as a triangle on a line. Needs the signature layer.
- G2 Placement on Home: bottom-right of the band hero, the waterline running the full inner width of the hero 24 px above its bottom edge, the fin 32 px from its right edge. On the phone (390 px) the line spans the hero, the fin is `96 x 34` px and sits above the create-league card, which stays after the hero as the contract's `aside` collapse places it. Needs the signature layer.
- G3 Motion on Home: the fin glides 24 px to the left along the waterline and back, 14 s, ease-in-out, looped. Under `prefers-reduced-motion` the fin is static at the rest position. Proposal. Needs the signature layer.
- G4 Static detail on other screens: a 1 px waterline in `#07577f` under each page title, the title's width, no fin. Decorative. Never in the draft room. Needs the signature layer.

## 7. Page and Home

- P1 Page background: `page`, `#092b43`. Token today.
- P2 Page background beyond flat: none. Needs the signature layer, unused.
- P3 Home: `placement` `band` / `heroSurface` `darkPanel` / `heroAlign` `start` / `regions` `cards` / `ctaSurface` `primary` / `ctaPlacement` `aside` / `updateRule` `none` / `asideHeading` `eyebrow`. The band gives the brief's "horizontal bands"; the red create-league tile is the red accent. Token today.
- P4 Phone Home: the hero band spans the screen with the title at the `heroFit` size, the create-league card follows in the reading column, and the latest update and active seasons stack below. The art crop is G2's. Token today.

## 8. Draft room

| Id  | Lever            | Value                                                |
| --- | ---------------- | ---------------------------------------------------- |
| R1  | Grounds and ink  | See section 3                                        |
| R2  | Action colour    | See section 3 (`onPrimary` on `primary` 5.37)        |
| R3  | Corner radii     | See S1: all `0`, within range                        |
| R4  | `edge.ring`      | `1`                                                  |
| R5  | `edge.ringColor` | `rule`                                               |
| R6  | `edge.drop`      | `0`                                                  |
| R7  | `edge.depth`     | `none`                                               |
| R8  | `tabEdge`        | `keyline` (draws no ring, so no per-tone edge check) |
| R9  | Hairline weight  | See S2: `1px`                                        |
| R10 | Header rule      | See S2 and S3: solid hairline, no decorations        |
| R11 | `workFont`       | See T7: Inter                                        |
| R12 | `titleFace`      | See T7: `label`                                      |
| R13 | Label case       | See T2: `uppercase`                                  |
| R14 | Score numeral    | See T2: Anton                                        |

Nothing animates in the draft room and it has no art. Every row is token today.

## 9. Classification, checks and curation

- M1 Mode: dark (`page` luminance 0.0219, under 0.18). Token today.
- M2 Contrast results, from the final slot values (computed with the guide's formula; floor in the last column):

| Check                                                            | Result                                    | Floor | Pass |
| ---------------------------------------------------------------- | ----------------------------------------- | ----- | ---- |
| `text` on `page` / `surface` / `raised` / `sunken`               | 12.91 / 11.62 / 10.68 / 9.48              | 4.5   | Yes  |
| `muted` on the same four                                         | 7.06 / 6.35 / 5.84 / 5.18                 | 4.5   | Yes  |
| `accent` and `link` on the same four                             | 6.26 / 5.63 / 5.17 / 4.59                 | 4.5   | Yes  |
| `linkHover` on `page`                                            | 9.19 (higher than `link` on every ground) | 4.5   | Yes  |
| `ruleStrong` on the same four                                    | 4.20 / 3.78 / 3.47 / 3.08                 | 3.0   | Yes  |
| `focusRing` on `sunken` (the lowest ground)                      | 9.48                                      | 3.0   | Yes  |
| `onPrimary` on `primary`                                         | 5.37                                      | 4.5   | Yes  |
| `sunken` against `raised` / against `page`                       | 1.13 / 1.36                               | 1.07  | Yes  |
| `page` on `text` (armed pill)                                    | 12.91                                     | 4.5   | Yes  |
| `text` on the hover-match tint (`#2f4b5e`)                       | 8.11                                      | 4.5   | Yes  |
| `overlay` ring on `page` / `raised` / `sunken`                   | 4.20 / 3.47 / 3.08                        | 3.0   | Yes  |
| Band edge on the hero fill (`surface`) / on `page`               | 3.78 / 4.20                               | 1.3   | Yes  |
| `--fo-win-gold-text` `#e2c25a` on `page` (shared, for reference) | 8.41                                      | 3.0   | Yes  |
| `primary` on `page` (information, a fill)                        | 2.40                                      | None  | n/a  |

Draft-room tab edge: `keyline`, no ring, no per-tone check. Token today.

- M3 IP notes: the fin and waterline are an independently drawn generic shape; no poster artwork, no film logo, no character or shark likeness. Anton is a free typeface under the SIL Open Font License 1.1, a substitute for the poster's custom lettering, with an original S terminal modification; it does not reproduce the poster title. No rights review is flagged beyond the brief's general one (copyright and trademark "require separate consideration"). Token today.
- M4 Curation tier: S-tier. Brief status line: "Retain — S-tier". Recognition: "S-tier." Token today.
- M5 Rationale: the tall condensed capitals and the navy, ocean and red palette carry the identification, and the fin on the waterline rewards recognition; the wordmark and the fin are each recognisable alone, so the two-element rule holds. Left out: the brief's "occasional rounded details" (every radius is `0` so the theme stays hard-edged and inside the draft room's ranges), a texture for the water, a per-theme footer, and any draft-room art or motion. Red is a fill only because it fails as text on the navy. Token today.
