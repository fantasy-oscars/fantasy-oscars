# Dark-mode button contrast: an edge for every primary state, and a disabled outline

Package: `dark-mode-button-contrast`. There is no mockup. The sources are the token files (`apps/web/src/theme/brands/*.ts`, `shared.ts`, `contract.ts`, `css.ts`), `apps/web/src/theme/tokens.ts`, the button rules in `apps/web/src/styles.css`, and the rules this package amends: 02-brand-tokens (§3.0b, §4.6, D12, M4) and 03-component-treatments (§3.3.3, §4.4.2).

Brand letters: A refined-gold, B red-carpet, C ballot, D noir, E festival, F technicolor, G lightbox. "L / D" means light / dark.

**Status: approved by the owner with every section 10 recommendation, and built.**

## 1. Scope

**In scope**

1. The five states of the `primary` button (rest, hover, pressed, focus, disabled) in all seven brands and both modes: 70 cells. For each cell, two measured numbers: the button's edge against every background it sits on, and the label against its fill.
2. The disabled treatment. It is one rule for every Button variant (02 M4 today), so primary, secondary, ghost, danger and destructive all take it. The owner chose full thresholds for disabled (3:1 edge, 4.5:1 label) over the WCAG exemption.
3. A choice between candidate approaches, with measured numbers (section 3), and the reason for the choice.
4. The files the build would change and the visual cells it would re-baseline (section 8).

**Not changed**

- Any code, token value, CSS or test. This ticket is one markdown file plus two supersession notes in 02 and 03.
- Brand colour values. The approach adds no contract slot and edits no `brands/*.ts` file.
- Fills and labels of rest, hover and pressed. They stay as they are. D12 stands (section 7).
- Secondary, ghost, danger and destructive enabled states, icon buttons, the draft-board pills, and the home hero CTA on a primary surface. Section 8.3 lists the ones that need a follow-up.
- Focus ring construction (Mantine outline, 2 px `focusRing`, 2 px offset; 03 §4.4.2).

**Backgrounds.** As 02 §3.0b: `page`, `surface`, `raised`, `sunken` and the draft card (`rgba(text, 0.03)` over `page`). Every ratio below is given as `page / surface / raised / sunken / draft card`.

## 2. Intent

Today a primary button's edge is its fill, plus a border mixed toward black. That works where the fill is far from the ground: C, D and G in dark mode (near-white on near-black, 12.9 or more). It fails in four palettes where the fill is a mid-tone: A and B light (gold on ivory, 1.68 to 2.10), E dark and F dark (green or cherry on near-black, 2.48 to 3.28). Hover and pressed then move the fill further from the ground in dark mode, because D12 makes them deeper. The disabled button fails in every palette: a `sunken` well with a `rule` border is 1.15 to 1.40 against the page.

The package gives every button the same kind of edge in every state and every brand: a 1 px ring in `muted`, which the contract already requires to pass 4.5 on all five backgrounds. The fill is free to be whatever the label needs. Disabled swaps the fill for an outline and keeps the same two readable numbers.

## 3. Candidates, measured

Method for every number in this file (WCAG 2.x relative luminance, `(L1 + 0.05) / (L2 + 0.05)`):

- Colours are 8-bit sRGB hex. The draft card is `rgba(text, 0.03)` over `page`, each channel rounded.
- Hover and pressed fills are `color-mix(in oklab, primary 92% / 84%, black)` (`tokens.ts`). They are computed by scaling oklab L, a and b, converting back and rounding. The method was checked against Chromium's computed `color-mix` output for six fills: oklab L agrees within 0.0005 (8-bit rounding).
- Edge = the outermost visible boundary of the button, measured against each background. Label = label colour against its fill (against each background where the fill is transparent).

A **cell** is brand × mode × state. 70 cells. A cell fails if any of its five edge ratios is under 3.0 or its label ratio is under 4.5. Focus cells pass in every candidate because the ring is `text` (at least 12.89); a focus cell is counted only through its edge in section 5.

| #   | Candidate                                                                                                                  | Failing cells | Where it fails                                                                                                                                                                                                       | Shared files          |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 0   | Today: fill plus border mixed 72 % (rest) or 62 % (hover, pressed) toward black; disabled is `sunken` with a `rule` border | 24            | Disabled in all 14 palettes (edge 1.15 to 1.40). A D and B D hover and pressed (2.70, 2.93). E D and F D rest, hover and pressed (1.14 to 1.40). If the fill is read as the edge, A L, B L, E D and F D fail 12 more | none (this is today)  |
| 1   | Hover and pressed go brighter in dark (D12 overturned), fill is the edge, disabled as today                                | 24            | A L and B L, all three states (1.68 to 2.86). E D and F D rest (2.48, 2.58). **F D hover label 4.23, pressed 3.83.** Disabled in all 14                                                                              | tokens.ts, styles.css |
| 2   | Retune the primary fills so the fill itself is 3:1 on every background and the label is 4.5:1                              | impossible    | A L, B L, E D: a feasible fill window of 0.03 to 0.04 luminance, which hover and pressed leave. F D: an empty window (below)                                                                                         | every brand file      |
| 3a  | Constant 1 px edge in `ruleStrong` for every state, deeper fills, disabled as an outline                                   | 0             | Passes, but 13 of 14 palettes have a background where the edge is only 3.05 to 3.17 (margin 0.05 to 0.17)                                                                                                            | tokens.ts, styles.css |
| 3b  | **Chosen.** Constant 1 px edge in `muted` for every state, deeper fills (D12 stands), disabled as a dashed outline         | 0             | Passes. Smallest edge ratio 5.14 (margin 2.14); smallest label ratio 5.19 (margin 0.69). No cell is within 0.2 of its threshold                                                                                      | tokens.ts, styles.css |

**Why candidate 1 fails.** Brightening a dark fill needs headroom. C, D and G in dark are near-white (#ede6d6, #f2f2f2, #f2e6e4): a 10 % white mix moves them by 1 to 4 levels per channel (#f2f2f2 to #f3f3f3), so the hover is barely visible, and it fixes nothing there because they already pass. For E D and F D the headroom exists but the label gives out: F D hover #d1434e carries `onPrimary` #fff6e5 at 4.23. It also leaves the light-mode fills and the disabled state untouched.

**Why candidate 2 fails.** For a fill to be its own 3:1 edge and carry its label at 4.5:1, its luminance must sit in a window set by the five backgrounds and by `onPrimary`:

| Palette | Fill must be (3:1 on all five backgrounds) | Label needs (4.5:1) | Window             | Fill today |
| ------- | ------------------------------------------ | ------------------- | ------------------ | ---------- |
| A L     | 0.252 or darker                            | 0.222 or lighter    | 0.222–0.252        | 0.449      |
| B L     | 0.230 or darker                            | 0.207 or lighter    | 0.207–0.230        | 0.449      |
| E D     | 0.147 or lighter                           | 0.183 or darker     | 0.147–0.183        | 0.113      |
| F D     | 0.169 or lighter                           | 0.167 or darker     | none (0.002 short) | 0.139      |

Gold would have to become a dark olive (A and B light) and `onPrimary` would still limit hover and pressed to the same sliver, so neither "deeper" nor "brighter" would be possible. F dark cannot be done at all without changing `onPrimary`. This is a brand-identity change in four files for four palettes, and it cannot make hover work. Rejected.

**Why 3b over 3a.** Both pass. `ruleStrong` was derived as "the lightest mix that reaches 3.05" (02 §3.0, D2), so it sits at the floor: 3.05 in E L, 3.06 in F L, and under 3.2 in 13 palettes. Any later change to a background or a rounding would break it. `muted` is already required to pass 4.5 on all five backgrounds (02 §3.0), so it carries the same guarantee with 1.5 to 4.5 points of room, with no new slot and no derived value. Primary reads slightly stronger than secondary (whose border is `ruleStrong`), which matches their hierarchy.

## 4. The chosen approach

### 4.1 Rules

| State                  | Fill                                                  | Edge (1 px `--fo-border-width`; 2 px in F) | Label                | Other                                                                                          |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------ | -------------------- | ---------------------------------------------------------------------------------------------- |
| Rest                   | `--brand-primary`                                     | solid `--brand-muted`                      | `--brand-on-primary` | F keeps its 3 px ink offset shadow (decorative, `text` against each background at least 12.89) |
| Hover                  | `color-mix(in oklab, primary 92%, black)` (unchanged) | solid `--brand-muted`                      | `--brand-on-primary` |                                                                                                |
| Pressed                | `color-mix(in oklab, primary 84%, black)` (unchanged) | solid `--brand-muted`                      | `--brand-on-primary` | Press translate and F's shadow collapse, as 03 §4.4.2                                          |
| Focus-visible          | as rest (or hover, if the pointer is also over it)    | solid `--brand-muted`                      | `--brand-on-primary` | Mantine outline, 2 px `--brand-focus-ring`, 2 px offset (unchanged)                            |
| Disabled (any variant) | none: `transparent`, so the ground shows through      | **dashed** `--brand-muted`                 | `--brand-muted`      | `cursor: not-allowed`, no shadow, no translate, no hover change, opacity 1                     |

The edge is one value in every primary state, so hover and pressed can move the fill without affecting the edge ratio. The new `--fo-button-primary-border` and `--fo-button-primary-border-hover` are both `var(--brand-muted)`. They keep their names, so `css.ts` and the generated-CSS snapshot do not change.

### 4.2 Why the focus cell is not weaker than the others

The focus ring sits 2 px outside the button and is `text`. The button's own `muted` edge stays under it. Both are measured: the edge in section 5, the ring in 5.8.

## 5. Measured values

Notation as 02 §3.0b. `Fill` and `Edge` are resolved hex. `Label` is the label colour and its ratio against the fill, which must be at least 4.5. The last column is the edge against `page / surface / raised / sunken / draft card`, each at least 3.0. In the Disabled rows there is no fill, so the label is measured against each background and its five ratios equal the edge ratios (same colour, `muted`); both must reach 4.5, and they do, so one set of numbers serves both thresholds.

### 5.0 Backgrounds (`page / surface / raised / sunken / draft card`)

| Brand · mode | page      | surface   | raised    | sunken    | draft card |
| ------------ | --------- | --------- | --------- | --------- | ---------- |
| A L          | `#fbf8f1` | `#f3eee2` | `#ffffff` | `#f3eee2` | `#f4f1ea`  |
| A D          | `#12110f` | `#26231f` | `#1c1a17` | `#26231f` | `#191815`  |
| B L          | `#f7f0ea` | `#ffffff` | `#ffffff` | `#efe4dc` | `#f0e9e4`  |
| B D          | `#0f0b0c` | `#1a1214` | `#1a1214` | `#241a1c` | `#161213`  |
| C L          | `#f5f1e8` | `#fbf9f4` | `#fbf9f4` | `#ebe6db` | `#eeebe2`  |
| C D          | `#14120f` | `#1c1a16` | `#1c1a16` | `#24211c` | `#1b1815`  |
| D L          | `#f4f4f4` | `#ffffff` | `#ffffff` | `#e9e9e9` | `#ededed`  |
| D D          | `#0b0b0b` | `#161616` | `#161616` | `#202020` | `#121212`  |
| E L          | `#ffffff` | `#f5f5f2` | `#f5f5f2` | `#ecebe6` | `#f8f8f8`  |
| E D          | `#0e0e0e` | `#181816` | `#181816` | `#22221f` | `#151515`  |
| F L          | `#fff6e5` | `#fbe9c9` | `#fffdf7` | `#fbe9c9` | `#f9efdf`  |
| F D          | `#1e1210` | `#3a251e` | `#2a1a16` | `#3a251e` | `#251916`  |
| G L          | `#ecedea` | `#ffffff` | `#ffffff` | `#e4e5e1` | `#e6e6e4`  |
| G D          | `#170f10` | `#221718` | `#221718` | `#2c1f20` | `#1e1516`  |

### 5.1 A Refined Gold

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#d4af37`                 | `#6a6252`        | `#1c1a16` 8.26                          | 5.69 / 5.21 / 6.03 / 5.21 / 5.35                      |
| Light · Hover    | `#be9c30`                 | `#6a6252`        | `#1c1a16` 6.61                          | 5.69 / 5.21 / 6.03 / 5.21 / 5.35                      |
| Light · Pressed  | `#a88a29`                 | `#6a6252`        | `#1c1a16` 5.24                          | 5.69 / 5.21 / 6.03 / 5.21 / 5.35                      |
| Light · Focus    | `#d4af37`                 | `#6a6252`        | `#1c1a16` 8.26                          | 5.69 / 5.21 / 6.03 / 5.21 / 5.35                      |
| Light · Disabled | none (page shows through) | `#6a6252` dashed | `#6a6252`, same five ratios as the edge | 5.69 / 5.21 / 6.03 / 5.21 / 5.35                      |
| Dark · Rest      | `#e2c25a`                 | `#a89f8e`        | `#12110f` 10.87                         | 7.20 / 5.97 / 6.63 / 5.97 / 6.78                      |
| Dark · Hover     | `#caad50`                 | `#a89f8e`        | `#12110f` 8.63                          | 7.20 / 5.97 / 6.63 / 5.97 / 6.78                      |
| Dark · Pressed   | `#b39946`                 | `#a89f8e`        | `#12110f` 6.80                          | 7.20 / 5.97 / 6.63 / 5.97 / 6.78                      |
| Dark · Focus     | `#e2c25a`                 | `#a89f8e`        | `#12110f` 10.87                         | 7.20 / 5.97 / 6.63 / 5.97 / 6.78                      |
| Dark · Disabled  | none (page shows through) | `#a89f8e` dashed | `#a89f8e`, same five ratios as the edge | 7.20 / 5.97 / 6.63 / 5.97 / 6.78                      |

### 5.2 B Red Carpet

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#d4af37`                 | `#6e5a58`        | `#1a1214` 8.76                          | 5.70 / 6.43 / 6.43 / 5.14 / 5.35                      |
| Light · Hover    | `#be9c30`                 | `#6e5a58`        | `#1a1214` 7.00                          | 5.70 / 6.43 / 6.43 / 5.14 / 5.35                      |
| Light · Pressed  | `#a88a29`                 | `#6e5a58`        | `#1a1214` 5.55                          | 5.70 / 6.43 / 6.43 / 5.14 / 5.35                      |
| Light · Focus    | `#d4af37`                 | `#6e5a58`        | `#1a1214` 8.76                          | 5.70 / 6.43 / 6.43 / 5.14 / 5.35                      |
| Light · Disabled | none (page shows through) | `#6e5a58` dashed | `#6e5a58`, same five ratios as the edge | 5.70 / 6.43 / 6.43 / 5.14 / 5.35                      |
| Dark · Rest      | `#e2c25a`                 | `#b8a8a0`        | `#1a1214` 10.61                         | 8.52 / 8.02 / 8.02 / 7.38 / 8.09                      |
| Dark · Hover     | `#caad50`                 | `#b8a8a0`        | `#1a1214` 8.42                          | 8.52 / 8.02 / 8.02 / 7.38 / 8.09                      |
| Dark · Pressed   | `#b39946`                 | `#b8a8a0`        | `#1a1214` 6.63                          | 8.52 / 8.02 / 8.02 / 7.38 / 8.09                      |
| Dark · Focus     | `#e2c25a`                 | `#b8a8a0`        | `#1a1214` 10.61                         | 8.52 / 8.02 / 8.02 / 7.38 / 8.09                      |
| Dark · Disabled  | none (page shows through) | `#b8a8a0` dashed | `#b8a8a0`, same five ratios as the edge | 8.52 / 8.02 / 8.02 / 7.38 / 8.09                      |

### 5.3 C Ballot

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#1c1a16`                 | `#5c554a`        | `#f5f1e8` 15.41                         | 6.53 / 6.99 / 6.99 / 5.91 / 6.17                      |
| Light · Hover    | `#181612`                 | `#5c554a`        | `#f5f1e8` 16.03                         | 6.53 / 6.99 / 6.99 / 5.91 / 6.17                      |
| Light · Pressed  | `#14120f`                 | `#5c554a`        | `#f5f1e8` 16.59                         | 6.53 / 6.99 / 6.99 / 5.91 / 6.17                      |
| Light · Focus    | `#1c1a16`                 | `#5c554a`        | `#f5f1e8` 15.41                         | 6.53 / 6.99 / 6.99 / 5.91 / 6.17                      |
| Light · Disabled | none (page shows through) | `#5c554a` dashed | `#5c554a`, same five ratios as the edge | 6.53 / 6.99 / 6.99 / 5.91 / 6.17                      |
| Dark · Rest      | `#ede6d6`                 | `#a39a88`        | `#14120f` 15.04                         | 6.71 / 6.23 / 6.23 / 5.75 / 6.34                      |
| Dark · Hover     | `#d4cebf`                 | `#a39a88`        | `#14120f` 11.91                         | 6.71 / 6.23 / 6.23 / 5.75 / 6.34                      |
| Dark · Pressed   | `#bcb6a9`                 | `#a39a88`        | `#14120f` 9.26                          | 6.71 / 6.23 / 6.23 / 5.75 / 6.34                      |
| Dark · Focus     | `#ede6d6`                 | `#a39a88`        | `#14120f` 15.04                         | 6.71 / 6.23 / 6.23 / 5.75 / 6.34                      |
| Dark · Disabled  | none (page shows through) | `#a39a88` dashed | `#a39a88`, same five ratios as the edge | 6.71 / 6.23 / 6.23 / 5.75 / 6.34                      |

### 5.4 D Noir

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#111111`                 | `#5a5a5a`        | `#f4f4f4` 17.17                         | 6.27 / 6.90 / 6.90 / 5.68 / 5.89                      |
| Light · Hover    | `#0e0e0e`                 | `#5a5a5a`        | `#f4f4f4` 17.55                         | 6.27 / 6.90 / 6.90 / 5.68 / 5.89                      |
| Light · Pressed  | `#0b0b0b`                 | `#5a5a5a`        | `#f4f4f4` 17.90                         | 6.27 / 6.90 / 6.90 / 5.68 / 5.89                      |
| Light · Focus    | `#111111`                 | `#5a5a5a`        | `#f4f4f4` 17.17                         | 6.27 / 6.90 / 6.90 / 5.68 / 5.89                      |
| Light · Disabled | none (page shows through) | `#5a5a5a` dashed | `#5a5a5a`, same five ratios as the edge | 6.27 / 6.90 / 6.90 / 5.68 / 5.89                      |
| Dark · Rest      | `#f2f2f2`                 | `#a3a3a3`        | `#0b0b0b` 17.58                         | 7.80 / 7.17 / 7.17 / 6.46 / 7.43                      |
| Dark · Hover     | `#d9d9d9`                 | `#a3a3a3`        | `#0b0b0b` 13.94                         | 7.80 / 7.17 / 7.17 / 6.46 / 7.43                      |
| Dark · Pressed   | `#c0c0c0`                 | `#a3a3a3`        | `#0b0b0b` 10.82                         | 7.80 / 7.17 / 7.17 / 6.46 / 7.43                      |
| Dark · Focus     | `#f2f2f2`                 | `#a3a3a3`        | `#0b0b0b` 17.58                         | 7.80 / 7.17 / 7.17 / 6.46 / 7.43                      |
| Dark · Disabled  | none (page shows through) | `#a3a3a3` dashed | `#a3a3a3`, same five ratios as the edge | 7.80 / 7.17 / 7.17 / 6.46 / 7.43                      |

### 5.5 E Festival

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#1f6b4a`                 | `#5f5e58`        | `#ffffff` 6.44                          | 6.50 / 5.95 / 5.95 / 5.45 / 6.12                      |
| Light · Hover    | `#1b5f41`                 | `#5f5e58`        | `#ffffff` 7.61                          | 6.50 / 5.95 / 5.95 / 5.45 / 6.12                      |
| Light · Pressed  | `#165339`                 | `#5f5e58`        | `#ffffff` 9.01                          | 6.50 / 5.95 / 5.95 / 5.45 / 6.12                      |
| Light · Focus    | `#1f6b4a`                 | `#5f5e58`        | `#ffffff` 6.44                          | 6.50 / 5.95 / 5.95 / 5.45 / 6.12                      |
| Light · Disabled | none (page shows through) | `#5f5e58` dashed | `#5f5e58`, same five ratios as the edge | 6.50 / 5.95 / 5.95 / 5.45 / 6.12                      |
| Dark · Rest      | `#1f6b4a`                 | `#a6a59e`        | `#ffffff` 6.44                          | 7.81 / 7.19 / 7.19 / 6.45 / 7.39                      |
| Dark · Hover     | `#1b5f41`                 | `#a6a59e`        | `#ffffff` 7.61                          | 7.81 / 7.19 / 7.19 / 6.45 / 7.39                      |
| Dark · Pressed   | `#165339`                 | `#a6a59e`        | `#ffffff` 9.01                          | 7.81 / 7.19 / 7.19 / 6.45 / 7.39                      |
| Dark · Focus     | `#1f6b4a`                 | `#a6a59e`        | `#ffffff` 6.44                          | 7.81 / 7.19 / 7.19 / 6.45 / 7.39                      |
| Dark · Disabled  | none (page shows through) | `#a6a59e` dashed | `#a6a59e`, same five ratios as the edge | 7.81 / 7.19 / 7.19 / 6.45 / 7.39                      |

### 5.6 F Technicolor

The border is 2 px in F (`borderWidth`). The 3 px ink offset shadow of rest and hover is decorative and sits outside the edge.

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#c8243b`                 | `#6e5443`        | `#fff6e5` 5.19                          | 6.50 / 5.84 / 6.85 / 5.84 / 6.12                      |
| Light · Hover    | `#b31f34`                 | `#6e5443`        | `#fff6e5` 6.19                          | 6.50 / 5.84 / 6.85 / 5.84 / 6.12                      |
| Light · Pressed  | `#9e1a2d`                 | `#6e5443`        | `#fff6e5` 7.41                          | 6.50 / 5.84 / 6.85 / 5.84 / 6.12                      |
| Light · Focus    | `#c8243b`                 | `#6e5443`        | `#fff6e5` 5.19                          | 6.50 / 5.84 / 6.85 / 5.84 / 6.12                      |
| Light · Disabled | none (page shows through) | `#6e5443` dashed | `#6e5443`, same five ratios as the edge | 6.50 / 5.84 / 6.85 / 5.84 / 6.12                      |
| Dark · Rest      | `#c8243b`                 | `#d1b79c`        | `#fff6e5` 5.19                          | 9.54 / 7.49 / 8.72 / 7.49 / 8.92                      |
| Dark · Hover     | `#b31f34`                 | `#d1b79c`        | `#fff6e5` 6.19                          | 9.54 / 7.49 / 8.72 / 7.49 / 8.92                      |
| Dark · Pressed   | `#9e1a2d`                 | `#d1b79c`        | `#fff6e5` 7.41                          | 9.54 / 7.49 / 8.72 / 7.49 / 8.92                      |
| Dark · Focus     | `#c8243b`                 | `#d1b79c`        | `#fff6e5` 5.19                          | 9.54 / 7.49 / 8.72 / 7.49 / 8.92                      |
| Dark · Disabled  | none (page shows through) | `#d1b79c` dashed | `#d1b79c`, same five ratios as the edge | 9.54 / 7.49 / 8.72 / 7.49 / 8.92                      |

### 5.7 G Lightbox

| Mode · state     | Fill                      | Edge             | Label and ratio                         | Edge vs page / surface / raised / sunken / draft card |
| ---------------- | ------------------------- | ---------------- | --------------------------------------- | ----------------------------------------------------- |
| Light · Rest     | `#141414`                 | `#575754`        | `#ffffff` 18.42                         | 6.17 / 7.25 / 7.25 / 5.73 / 5.80                      |
| Light · Hover    | `#111111`                 | `#575754`        | `#ffffff` 18.88                         | 6.17 / 7.25 / 7.25 / 5.73 / 5.80                      |
| Light · Pressed  | `#0d0d0d`                 | `#575754`        | `#ffffff` 19.44                         | 6.17 / 7.25 / 7.25 / 5.73 / 5.80                      |
| Light · Focus    | `#141414`                 | `#575754`        | `#ffffff` 18.42                         | 6.17 / 7.25 / 7.25 / 5.73 / 5.80                      |
| Light · Disabled | none (page shows through) | `#575754` dashed | `#575754`, same five ratios as the edge | 6.17 / 7.25 / 7.25 / 5.73 / 5.80                      |
| Dark · Rest      | `#f2e6e4`                 | `#b49a98`        | `#170f10` 15.48                         | 7.21 / 6.66 / 6.66 / 6.05 / 6.83                      |
| Dark · Hover     | `#d9cecc`                 | `#b49a98`        | `#170f10` 12.27                         | 7.21 / 6.66 / 6.66 / 6.05 / 6.83                      |
| Dark · Pressed   | `#c0b6b5`                 | `#b49a98`        | `#170f10` 9.53                          | 7.21 / 6.66 / 6.66 / 6.05 / 6.83                      |
| Dark · Focus     | `#f2e6e4`                 | `#b49a98`        | `#170f10` 15.48                         | 7.21 / 6.66 / 6.66 / 6.05 / 6.83                      |
| Dark · Disabled  | none (page shows through) | `#b49a98` dashed | `#b49a98`, same five ratios as the edge | 7.21 / 6.66 / 6.66 / 6.05 / 6.83                      |

### 5.8 Focus ring (the ring is `focusRing` = `text`; the button's own edge is in the Focus rows above)

| Brand · mode | Ring colour | Ring vs page / surface / raised / sunken / draft card |
| ------------ | ----------- | ----------------------------------------------------- |
| A L          | `#1c1a16`   | 16.38 / 15.01 / 17.37 / 15.01 / 15.40                 |
| A D          | `#f3eee3`   | 16.31 / 13.52 / 15.01 / 13.52 / 15.34                 |
| B L          | `#1e1416`   | 15.95 / 18.00 / 18.00 / 14.40 / 14.98                 |
| B D          | `#f5ede6`   | 16.90 / 15.90 / 15.90 / 14.63 / 16.05                 |
| C L          | `#1c1a16`   | 15.41 / 16.51 / 16.51 / 13.96 / 14.57                 |
| C D          | `#ede6d6`   | 15.04 / 13.97 / 13.97 / 12.90 / 14.22                 |
| D L          | `#111111`   | 17.17 / 18.88 / 18.88 / 15.55 / 16.13                 |
| D D          | `#f2f2f2`   | 17.58 / 16.16 / 16.16 / 14.55 / 16.73                 |
| E L          | `#0e0e0e`   | 19.30 / 17.67 / 17.67 / 16.17 / 18.18                 |
| E D          | `#f5f5f2`   | 17.67 / 16.28 / 16.28 / 14.60 / 16.72                 |
| F L          | `#2a1a12`   | 15.59 / 14.03 / 16.45 / 14.03 / 14.69                 |
| F D          | `#fff1dc`   | 16.42 / 12.89 / 15.00 / 12.89 / 15.35                 |
| G L          | `#141414`   | 15.68 / 18.42 / 18.42 / 14.56 / 14.74                 |
| G D          | `#f2e6e4`   | 15.48 / 14.30 / 14.30 / 13.00 / 14.66                 |

### 5.9 Summary of margins

All 70 cells pass. **No cell has a margin below 0.2** over its threshold. The tightest:

- Edge: 5.14 (B L, `sunken`), margin 2.14. The edge uses `muted`, which the contract holds at 4.5 or more.
- Label: A L pressed 5.24 (margin 0.74), F rest 5.19 (margin 0.69, both modes), B L pressed 5.55, A D pressed 6.80.
- Disabled label: 5.14 (B L, `sunken`), margin 0.64.
- Focus ring: 12.89 (F D, `surface`), margin 9.89.

For the record, the rejected candidate 3a (`ruleStrong`) is the one with cells under 0.2. Its weakest background per palette is 3.05 (E L), 3.06 (F L), 3.08 (A D, B D, E D, G D), 3.09 (B L), 3.10 (A L, D D), 3.11 (C D), 3.12 (C L), 3.14 (G L) and 3.17 (D L). That is 13 of 14 palettes within 0.2 of the floor on at least one background. F D is the exception at 3.84.

## 6. How disabled stays visibly unavailable at full contrast

A disabled button no longer looks like a faded call to action. It stops being filled and stops being a button-shaped object at all, while staying fully legible.

| Property     | Enabled primary        | Enabled secondary         | Disabled (all variants)        |
| ------------ | ---------------------- | ------------------------- | ------------------------------ |
| Fill         | primary (solid)        | `raised`                  | none: the ground shows through |
| Edge         | solid `muted`          | solid `ruleStrong`        | **dashed** `muted`             |
| Label        | `onPrimary`            | `text`                    | `muted`                        |
| Shadow       | F: 3 px ink offset     | none                      | none (F loses its offset)      |
| Press, hover | fill moves; translates | `sunken` well; translates | nothing moves; no hover change |
| Cursor       | pointer                | pointer                   | `not-allowed`                  |

- **The fill is the main cue.** The heaviest thing on a primary button is its fill. Removing it is the largest change a disabled state can make that costs no contrast: label and edge measure 5.14 to 9.54 in every palette (section 5).
- **Dashed edge.** The one outline style no enabled button uses. The 3:1 is a property of the colour, so a dashed line holds it. The ratios in section 5 are for the line's colour; the owner should still look at the rendering (decision 2).
- **Label.** For primary the label switches from `onPrimary` to `muted`. It is never lower than 5.14, so it reads clearly; the change tells the player it is not live.
- **Cursor and motion.** `not-allowed`, and no state ever moves the button.
- **No opacity fade.** Opacity stays 1, as 02 M4 already has it.
- **Ghost and danger.** Their enabled forms have no filled well. A disabled ghost gains the dashed edge, which is the distinction. A disabled danger loses its red label and border for `muted`.
- **Reasons.** Disabled-with-a-reason keeps the visible helper text under the button (03 §4.4.2). It is the one cue that says why.
- **Screen readers** are unaffected: `disabled` or `aria-disabled` remains the only semantic signal.

Disabled is not distinguishable by contrast, so the owner should confirm the look at review (decision 2).

## 7. D12: reaffirmed, not overturned

D12 (02 §5) says dark-mode hover goes deeper, not brighter, because brightening near-white primaries (C, D, G) has no headroom. The measurements here confirm it and show a second reason: in E D and F D the fill is already close to the ground (3.00 and 3.28 on `page`), so a deeper hover moves it toward the ground (2.54 and 2.75). Under today's rules that fails the edge. Under this approach the edge is not the fill, so deeper is safe: every hover and pressed label reaches at least 5.24.

The option of overturning D12 was tested (candidate 1) and rejected: it breaks F D's label (4.23 on hover, 3.83 pressed) and cannot move C, D or G.

**Correction to 03 §3.3.3.** The hover and pressed label ratios in that table were blended in sRGB, but the CSS mixes in oklab (`tokens.ts`), which is darker. The figures in section 5 replace them: for example A L hover 6.61 (not 7.00), pressed 5.24 (not 5.88); C D hover 11.91 (not 12.65); D D pressed 10.82 (not 12.13). Every figure still passes. A supersession note is added in 03.

## 8. Files touched, and what to re-baseline

### 8.1 Shared files the build changes

| File                                                                         | Change                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/theme/tokens.ts`                                               | `--fo-button-primary-border` and `--fo-button-primary-border-hover`: both become `var(--brand-muted)` (were 72 % and 62 % mixes toward black). Names stay, so the readers do not change. The hover and active fill tokens are untouched                                                                                                                                       |
| `apps/web/src/styles.css`                                                    | The disabled block (`.mantine-Button-root:disabled:not([data-loading])` and `[data-disabled]`): `background: transparent`, `--button-bg` and `--button-hover` transparent, `border-style: dashed` with `--button-bd: var(--fo-border-width) dashed var(--brand-muted)`, `border-color` and `color` `var(--brand-muted)`. The primary block (about 2328 to 2361) needs no edit |
| `docs/design/prescriptions/02-brand-tokens.md`, `03-component-treatments.md` | Supersession notes only (this ticket)                                                                                                                                                                                                                                                                                                                                         |

### 8.2 Shared files read but not changed

- `apps/web/src/theme/brands/css.ts` (`--brand-home-cta-button-bd` and `-bd-hover`, lines about 340 to 346) and `apps/web/tests/unit/brand/brands.css.snapshot`: both read the token names, which do not change. On a non-primary CTA surface (`ctaSurface` other than `primary`) the home button picks up the new edge automatically; the generated-CSS snapshot is unchanged.
- `apps/web/src/theme/brands/*.ts` and `contract.ts`: no slot or value changes.
- `apps/web/src/theme/index.ts` (Mantine theme): no change. The `data-fo-variant` skin does the work.
- `apps/web/src/styles.css` lines 31, 134 and 227 (`--mantine-color-blue-filled-hover`): read the hover fill, unchanged.

### 8.3 Not covered, for a follow-up (decision 4)

- **Icon buttons** (`ActionIcon`, 03 §4.4.3): disabled is "icon `muted` at 50 % opacity", which fails 4.5 under the owner's rule. Ghost and danger icon buttons have no edge at all.
- **Secondary and ghost enabled** edges: secondary's border is `ruleStrong` (3.05 or more), ghost has no edge.
- **Danger and destructive** enabled edges (`--fo-danger-text`: 4.46 or more per 03 §3.3.4; the destructive fill and its border).
- **Draft-board pills and rail buttons** (`.dr-pill-btn`, the pre-draft stub at `styles.css` ~1522, the end-stop button at ~1773) and `ContenderPreviewRow.tsx`, which carry their own disabled rules.
- **Buttons on a primary surface** (home hero CTA with `ctaSurface = primary`: fill `onPrimary`, edge `onPrimary`, on `primary`): `onPrimary` against `primary` is 5.19 or more (02 §4.6), not changed.

### 8.4 Visual cells to re-baseline

All seven brands × both modes × both viewports, for every screen that renders a primary or a disabled Mantine button (the edge colour or the disabled well changes). By inspection of `tests/visual/matrix.ts`, the candidates are:

- Primary buttons: `home-logged-out`, `home-logged-in`, `home-new-user`, `login`, `register`, `forgot-password`, `reset-password`, `leagues-empty`, `league-detail*`, `season-create-*`, `full-season-*`, `season-pending`, and the `circuit-*` screens with a filled action (`circuit-waivers*`, `circuit-roster-window`, `circuit-draft-lobby`).
- Disabled buttons: `circuit-draft-lobby-not-live` and `draft-pending-not-live` (Start draft disabled), `season-create-full-unavailable`, `season-create-*-coming-soon`, `league-detail-*coming-soon`, `draft-live-focus-disabled`, plus any form whose submit is disabled when empty.
- Brand columns: `default` (A), `red-carpet`, `noir` and, as 02 §6.1 and later chunks add them, `ballot`, `festival`, `technicolor`, `lightbox`. The key-screen subset applies to the new brands.

This list is an upper bound from reading the matrix. The build ticket re-baselines the cells whose pixels actually differ (run `test:visual`, review the diff, `test:visual:update`). Rest and hover fills do not change, so A to G primary buttons differ only by the border colour. Disabled buttons differ visibly.

## 9. Risks

- **Muted edge on near-black fills (C L, D L, G L).** A 1 px mid-grey ring around a near-black fill is subtle but present. It is the measured 5.68 to 7.25, so it is legible.
- **A grey ring around gold (A and B light).** A taupe edge on gold. A and B were already the palettes where the fill alone failed (1.68 to 2.10), so the ring is the only thing that makes them pass. If the owner dislikes it, the alternative is 3a (`ruleStrong`, lighter, tighter margins).
- **Dashed borders in Safari.** Dashed 1 px borders can render as dots at some zoom levels. The contrast is the same either way.
- **`muted` later changes.** 02 §3.0 requires `muted` at 4.5 or more on all four backgrounds and the draft card, and `brandContract.test.ts` enforces it on the four backgrounds (not the draft card). If a later slot change lowers that, this prescription's edge fails with it. The build ticket should add a unit assertion over all 14 palettes (edge pairs at 3.0, label pairs at 4.5, five backgrounds including the draft card).
- **Rounding.** Hover and pressed fills are mixed in the browser and rounded to 8 bits. Ratios are given to two places and none is within 0.2 of a threshold, so a ±1 level rounding difference cannot change a verdict.

## 10. Decisions for the owner

The owner approved every recommendation below on 2026-12-22.

1. **Approve candidate 3b** (a constant `muted` edge, deeper fills, dashed disabled outline), or choose 3a (`ruleStrong`; works, but 13 of 14 palettes sit within 0.2 of the 3:1 floor).
2. **Disabled look.** The recommendation is transparent fill, dashed `muted` edge, `muted` label. Alternatives: a solid `muted` edge with a `sunken` fill (today's well, with a stronger edge; closer to what players know, but it reads less clearly as unavailable), or a dotted edge.
3. **D12.** Confirm it stays (recommended). Overturning it is possible only at the cost of F D's label (4.23).
4. **Follow-up scope.** Whether the same edge rule is extended to icon buttons (disabled icons at 50 % opacity fail 4.5 under the rule you chose), secondary and ghost edges, and the draft-board pill and rail buttons (8.3). The recommendation is to build the primary and the shared disabled rule first, and raise one follow-up ticket for the rest.
5. **Re-baselining.** Approve re-baselining the cells in 8.4 in the build ticket, rather than a separate ticket.
6. **Correction to 03 §3.3.3.** Confirm that the oklab hover and pressed figures in section 5 replace that table's sRGB ones (D12 itself is unaffected).
