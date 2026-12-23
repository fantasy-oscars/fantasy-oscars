# Fill guide

How to turn a mockup or a `brief.md` entry into a filled theme document (`theme-template.md`, defined by `theme-format.md`). The finished example is `themes/amity.md`.

## 1. Set up

1. Copy `theme-template.md` to `themes/<slug>.md`. The slug is the codename, lower case, hyphenated.
2. Fill section 1 from the entry in `films.md` (codename, film, year) and decide the `id` slug and label.
3. Note the fixed decisions in `theme-format.md`: one mode, art and motion on Home only, "Fantasy Oscars" as the accessible name, no footers. A mockup that shows two modes, motion in the draft room, a per-theme footer or a renamed wordmark is trimmed to these rules, and the trim is written into M5.

## 2. Read the source

A brief entry has five lines. Each fills a part of the document.

| Brief line          | Fills                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wordmark            | W1 face (the first free typeface named), W2 weight and case, W4 letter changes (the "adjusted" letters), M3 licence note                                |
| Palette             | The design colours for C1, C5, C10 and C12, and the mode (M1). The rest of section 3 is derived                                                         |
| Interface           | S1 to S3 (corners, borders, shadows, decorations), P3 (layout: "horizontal bands" is `band`, "diagonal panels" has no slot, so note it), T1 to T5 voice |
| Signature detail    | G1 to G4                                                                                                                                                |
| Recognition, Status | M4 curation tier and M5 rationale                                                                                                                       |

From a mockup, measure instead of guessing: sample colours with the eyedropper and write the hex values; read the wordmark's face and measure its tracking against the face's default; note corner radii in px, border and rule weights, and the signature art's rendered size at desktop and at 390 px.

Anything the source does not say is "template" or "none", never invented. Anything the contract cannot express (a diagonal panel, a texture, a glow beyond the draft room's `glow`) goes in the item marked "needs the signature layer" with enough detail to build it.

## 3. Choose the design colours

1. **Mode.** Compute the relative luminance of the page colour (section 5). Under 0.18 the theme is dark, else light. Enter it in M1. If the brief's palette has a deep colour (navy, black), use it as `page` for a dark theme; if it has a cream or white, use it for a light one.
2. **`page`**: the brief's ground colour.
3. **`text`**: the brief's white (dark theme) or black (light theme).
4. **`primary`**: the strongest action colour in the palette (a red, a green). It is a fill, so it does not need to read as text on `page`.
5. **`accent`**: the palette's second colour, if it is not the same as `primary`. It is ink for highlights, so it must pass 4.5 on the grounds, or be marked fill-only and then `link` takes its own value.
6. The remaining slots are derived (section 4).

## 4. Derive the missing slots

A "mix" is a straight blend in sRGB: `mix(a, b, t)` takes each channel `a + (b - a) * t`, with `t` between 0 and 1, rounded to the nearest whole number and written as lower-case `#rrggbb`. "Toward" names the colour at `t = 1`. In every rule `text` is the theme's ink, so a dark theme blends toward light and a light theme toward dark with the same rule.

Derive in this order.

| Order | Slot         | Rule                                                                                                                                              |
| ----- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `surface`    | `mix(page, text, 0.04)`                                                                                                                           |
| 2     | `raised`     | `mix(page, text, 0.07)`                                                                                                                           |
| 3     | `sunken`     | `mix(page, text, 0.11)`. Check at least 1.07:1 against `raised` and against `page`; add 0.02 to `t` until it holds                                |
| 4     | `faint`      | `mix(page, text, 0.25)`                                                                                                                           |
| 5     | `rule`       | `mix(page, text, 0.14)`                                                                                                                           |
| 6     | `muted`      | `mix(text, page, 0.30)`. If it is under 4.5 on any ground (`page`, `surface`, `raised`, `sunken`), lower `t` by 0.05 and retry                    |
| 7     | `ruleStrong` | `mix(page, text, t)` with `t` starting at 0.05 and rising by 0.01 until it reaches 3:1 on all four grounds                                        |
| 8     | `onPrimary`  | `text` or `page`, whichever has the higher contrast on `primary`. It must reach 4.5; otherwise pick a new `primary` (darken or lighten it by 5 %) |
| 9     | `accent`     | If the design colour passes 4.5 on all four grounds, use it. Otherwise `mix(design, text, t)` with `t` rising by 0.01 until it does               |
| 10    | `link`       | `accent`                                                                                                                                          |
| 11    | `linkHover`  | `mix(link, text, 0.5)`                                                                                                                            |
| 12    | `focusRing`  | `text`                                                                                                                                            |

Mark each value `given` or `derived`. When the source supplies a value for a derived slot, use the source's value and re-run the floor check; if it fails, say so in M2 and use the derived value instead.

### Shadows

Shadows are written, not mixed. Use the ring form the flat brands use, with "no shadow" as `0 0 0 0 transparent`:

- `card`: `0 0 0 1px <rule>`
- `raised`: `0 0 0 1px <ruleStrong>`
- `overlay`: `0 0 0 1px <ruleStrong>`, plus any depth the theme wants. The ring must reach 3:1 on `page`, `raised` and `sunken`
- `hero`: `0 0 0 0 transparent` for an open hero; `0 0 0 1px <ruleStrong>` for a band (the band edge must reach 1.3:1 against the band and the page)

Write the colours as hex values, since shadow strings take raw colours.

## 5. Compute contrast

WCAG relative luminance and contrast ratio. For a colour `#rrggbb`:

1. Take each channel `c` as `value / 255`.
2. Linearise: if `c <= 0.03928`, `c / 12.92`; else `((c + 0.055) / 1.055) ^ 2.4`.
3. `L = 0.2126 * R + 0.7152 * G + 0.0722 * B`.

Contrast of two colours is `(Lhigh + 0.05) / (Llow + 0.05)`, rounded to two decimals. Round down at the second decimal when a figure sits on a floor, so a "4.50" is real.

A scratch script is the easy way: keep it outside the repository (for example in the execution's scratch directory) and paste the results into the document. A spreadsheet works too.

### Checklist

Compute all of these from the final slot values and enter them in M2. Every row must pass; if one fails, change the slot (not the floor) and recompute.

| Check                                                              | Floor                                   |
| ------------------------------------------------------------------ | --------------------------------------- |
| `text` on `page`, `surface`, `raised`, `sunken`                    | 4.5                                     |
| `muted` on the same four                                           | 4.5                                     |
| `accent` and `link` on the same four (unless fill-only)            | 4.5                                     |
| `linkHover` on the same four                                       | 4.5                                     |
| `ruleStrong` on the same four                                      | 3.0                                     |
| `focusRing` on the same four                                       | 3.0                                     |
| `onPrimary` on `primary`                                           | 4.5                                     |
| `sunken` against `raised`, and against `page`                      | 1.07                                    |
| `page` on `text` (armed pill: page ink on ink fill)                | 4.5                                     |
| `text` on the hover-match tint (`raised` mixed 10 % toward `text`) | 4.5                                     |
| `overlay` ring on `page`, `raised`, `sunken`                       | 3.0                                     |
| Band edge (`hero` ring) on the hero fill and on `page`             | 1.3, when `placement` is `band`         |
| Shared gold text on `page` (hero tone `accent`, update rule)       | 3.0, when either uses it                |
| Ring and drop tab edges per tone (06, 4.4)                         | 3.0, when `tabEdge` is `ring` or `drop` |

`primary` on `page` is recorded for information. It is a fill, and where a rule paints it as text the reader uses `text`.

The shared values used by the checks are `--fo-win-gold-text` (`#e2c25a` in a dark theme, `#8a6a14` in a light one), `--fo-win-gold-on` (`#0d0d0d`), `--fo-danger` (`#b34b42`) and `--fo-danger-on` (`#f7f8fc`), from `shared.ts`.

## 6. Fill the rest

- **Wordmark (section 2).** Pick the closest free face from `brief.md` section 7, then set weight, case and tracking to match the poster. Choose the two-tone method that matches the poster's colour split (one colour for both words is `stop` or `weight`; a colour change is `colour`). List every glyph that differs from the face in W4. Set the hero size: `heroMax` is the largest px the hero title may take on desktop, `heroFit` is the percentage of the hero's inner width, 8 to 30; condensed faces take higher values than wide ones. Check against `HERO_FIT_RANGE`.
- **Typography (4).** Display is usually the wordmark's face. Body and the draft-room work font are neutral: take `Inter` unless the theme needs another family from `ROOM_WORK_FONTS`. For `titleFace`, use `display` only when the display family is in `ROOM_TITLE_FONTS`; otherwise `label` or `work`. List weights 400, 500, 600 and 700 of the work font in T6. Any family missing from `fontCatalog.ts`, `ROOM_WORK_FONTS` or `ROOM_TITLE_FONTS` is noted in T6; it is a prerequisite change, not a signature-layer item.
- **Edges (5).** Square (`0`) radii and `square` buttons for hard-edged briefs, soft radii within the ranges for rounded ones. Turn on a decoration only when the brief calls for it.
- **Signature (6).** Describe the art in SVG terms (paths, circles, lines) with its viewBox and size. Placement, motion and phone behaviour are Home only. Motion needs a reduced-motion state. If the brief has no signature detail, write "none" in G1 to G4.
- **Home and phone (7).** Choose the nearest `placement`, `heroSurface`, `regions`, `ctaSurface`, `ctaPlacement`, `updateRule` and `asideHeading` from their enums. For the phone, state what the contract's collapse produces at 390 px and any crop of the art.
- **Draft room (8).** `edge`: copy the theme's card edge (ring 1, `rule`, drop 0, depth `none` for a flat theme). Prefer `keyline`, `double`, `flat` or `lift` for `tabEdge`; `ring` and `drop` need the per-tone edge check. Never record art or motion.
- **Curation (9).** M3: say what is original and what is a substitute, give the font licences (Google Fonts families are SIL Open Font License 1.1), and name anything that needs a rights review. M4: copy the tier and the status line from the brief. M5: say which two elements carry the identification and what was left out.

## 7. Before handing over

- Every item has a value or "none"/"template", and a mark taken from `theme-format.md`.
- Every colour row has a contrast figure and every checklist row passes.
- Items marked "needs the signature layer" have enough detail to build from.
- The draft-room section has no art, motion or per-theme footer, and the accessible name is "Fantasy Oscars".
