// The per-brand design contract. Every brand fills every slot below for its one
// colour mode (its primary mode in BRAND_CATALOG). Values live in one definition
// file per brand (for example refined-gold.ts); everything else in the app reads
// the generated CSS custom properties (see css.ts). Raw colours, fonts and radii
// are allowed only in this folder (enforced by .github/scripts/tokens-check.mjs).
import type { BrandId } from "@fantasy-oscars/shared/brands";
import type { FontSlots } from "./fontCatalog";

export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/** Colour slots, filled per brand. Values are `#rrggbb` or `rgba(r, g, b, a)`. */
export const COLOR_SLOTS = [
  "page",
  "surface",
  "raised",
  "sunken",
  "text",
  "muted",
  "faint",
  "rule",
  "ruleStrong",
  "primary",
  "onPrimary",
  "accent",
  "link",
  "linkHover",
  "focusRing"
] as const;
export type ColorSlot = (typeof COLOR_SLOTS)[number];
export type ColorSlots = Record<ColorSlot, string>;

/** Shadow slots, filled per brand. Values are CSS box-shadow lists. */
export const SHADOW_SLOTS = ["card", "raised", "overlay", "hero"] as const;
export type ShadowSlot = (typeof SHADOW_SLOTS)[number];
export type ShadowSlots = Record<ShadowSlot, string>;

/**
 * The Home hero panel (`darkPanel` and `accentPanel` heroes): a fixed fill that
 * is not one of the page colours, with its own ink. Emitted as `--brand-hero-*`.
 */
export type HeroPanelSlots = {
  /** Fill of the panel (`--brand-hero-panel`). */
  panel: string;
  /** Text on the panel (`--brand-hero-ink`, and its channels as `--brand-hero-ink-rgb`). */
  ink: string;
  /** Secondary text and the hero CTA edge on the panel (`--brand-hero-muted`). */
  muted: string;
  /**
   * The wordmark's tone colour as it reads on the panel (at least 3:1), or null
   * when no value of it does; the second word then takes the hero ink
   * (`--brand-hero-tone`).
   */
  tone: string | null;
};

/**
 * Colours the brand paints outside its page palette, named for their role.
 * Emitted under the role names, never under a mode name.
 */
export type RoleSlots = {
  /** Required for a panel hero; null for an `open` hero. */
  heroPanel: HeroPanelSlots | null;
  /** Ground of an inverted icon: a dark circle (`--brand-inverted-icon-page`). */
  invertedIconPage: string;
  /** Glyph of an inverted icon (`--brand-inverted-icon-text`). */
  invertedIconText: string;
  /** Ink of the neutral focus rings on the draft board (`--brand-neutral-focus-ring-rgb`). */
  neutralFocusRing: string;
};

export const TEXT_CASES = ["none", "uppercase", "lowercase", "capitalize"] as const;
export type TextCase = (typeof TEXT_CASES)[number];

/**
 * How the second word of the wordmark differs: `stop` keeps both words alike and adds a
 * trailing full stop; `colourItalic` sets it in the tone colour and italic, at the
 * wordmark's own weight.
 */
export const TWO_TONE_METHODS = [
  "colour",
  "colourItalic",
  "italic",
  "weight",
  "stop"
] as const;
export type TwoToneMethod = (typeof TWO_TONE_METHODS)[number];

/** Colours the active nav indicator may take; `gold` is the shared win-gold text colour. */
export const NAV_ACTIVE_COLORS = ["primary", "accent", "text", "gold"] as const;
export type NavActiveColor = (typeof NAV_ACTIVE_COLORS)[number];

/** Colours the wordmark's second word (or full stop) may take. */
export const WORDMARK_TONE_COLORS = ["primary", "accent", "gold"] as const;
export type WordmarkToneColor = (typeof WORDMARK_TONE_COLORS)[number];

export const BUTTON_SHAPES = ["pill", "rounded", "square"] as const;
export type ButtonShape = (typeof BUTTON_SHAPES)[number];

export const RULE_STYLES = ["solid", "double"] as const;
export type RuleStyle = (typeof RULE_STYLES)[number];

export const NAV_TREATMENTS = ["pill", "underline"] as const;
export type NavTreatment = (typeof NAV_TREATMENTS)[number];

/** Closed list of decorations; each is a plain on/off switch. */
export const DECORATIONS = [
  "doubleRules",
  "offsetShadow",
  "frameBorders",
  "greasePencil"
] as const;
export type Decoration = (typeof DECORATIONS)[number];

export const ACCENT_STYLES = ["normal", "italic"] as const;
export type AccentStyle = (typeof ACCENT_STYLES)[number];

/**
 * `column`: the Home hero tops the reading column. `masthead`: it spans both columns.
 * `band`: it spans both columns and its fill runs the full viewport width, with a
 * 1 px edge above and below and its content aligned to the page column.
 */
export const HOME_PLACEMENTS = ["column", "masthead", "band"] as const;
export type HomePlacement = (typeof HOME_PLACEMENTS)[number];

/**
 * `darkPanel`: a dark panel. `accentPanel`: a panel in an accent hue. Both take
 * their colours from `roles.heroPanel`. `open`: type on the page with a rule under it.
 */
export const HERO_SURFACES = ["darkPanel", "accentPanel", "open"] as const;
export type HeroSurface = (typeof HERO_SURFACES)[number];

export const HERO_ALIGNS = ["start", "center"] as const;
export type HeroAlign = (typeof HERO_ALIGNS)[number];

/** `cards`: the Home update is a card. `open`: it sits on the page, with a rule beside the side column. */
export const HOME_REGIONS = ["cards", "open"] as const;
export type HomeRegions = (typeof HOME_REGIONS)[number];

/** `primary`: the create-league card is filled with the primary colour. */
export const CTA_SURFACES = ["card", "primary"] as const;
export type CtaSurface = (typeof CTA_SURFACES)[number];

/** `hero`: the create-league card sits inside the hero, after the tagline (DOM and focus order follow). */
export const CTA_PLACEMENTS = ["aside", "hero"] as const;
export type CtaPlacement = (typeof CTA_PLACEMENTS)[number];

/** `accent`: a 1 px rule in the Home accent ink above the latest update. */
export const UPDATE_RULES = ["none", "accent"] as const;
export type UpdateRule = (typeof UPDATE_RULES)[number];

/**
 * Colour of the hero wordmark's second word. `wordmark`: as the header wordmark's
 * tone reads on the hero. `accent`: the Home accent ink (the shared ceremony gold)
 * as it reads on the hero; a brand's `accent` slot is often the hero panel itself.
 */
export const HERO_TONE_COLORS = ["wordmark", "accent"] as const;
export type HeroToneColor = (typeof HERO_TONE_COLORS)[number];

/** Style of the hero wordmark's second word; `normal` keeps the wordmark's own treatment. */
export const HERO_TONE_STYLES = ["normal", "italic"] as const;
export type HeroToneStyle = (typeof HERO_TONE_STYLES)[number];

/** `eyebrow`: the side column's heading is a small, uppercase, letter-spaced label. */
export const ASIDE_HEADINGS = ["title", "eyebrow"] as const;
export type AsideHeading = (typeof ASIDE_HEADINGS)[number];

/** Bounds of `heroFit`, a percentage of the hero's inner width. */
export const HERO_FIT_RANGE = { min: 8, max: 30 } as const;

export type TypeSlots = {
  displayFont: string;
  bodyFont: string;
  numeralFont: string;
  labelFont: string;
  labelCase: TextCase;
  labelLetterSpacing: string;
  /** Font weight of titles and the hero title (`--brand-display-weight`). */
  displayWeight: string;
  /** Text case of titles (`--brand-display-case`); the draft room overrides it to none. */
  displayCase: TextCase;
  /** Letter-spacing of display titles (`--brand-display-tracking`); each display face needs its own. */
  displayTracking: string;
  /** Letter-spacing of the page hero title (`--brand-hero-tracking`); large sizes can want a different value than card titles. */
  heroTracking: string;
  /** Word-spacing of display titles (`--brand-display-word-spacing`); faces with a narrow space glyph need more. */
  displayWordSpacing: string;
  h1Size: string;
  h2Size: string;
  h3Size: string;
  bodySize: string;
  /** Font of the Home hero tagline (`--brand-font-accent`). */
  accentFont: string;
  /** Style of the Home hero tagline (`--brand-accent-style`). */
  accentStyle: AccentStyle;
};

/** Composition of Home. Components read the derived `--brand-home-*` properties, never these enums. */
export type HomeSlots = {
  placement: HomePlacement;
  heroSurface: HeroSurface;
  heroAlign: HeroAlign;
  /** Largest hero title size on desktop, in px. */
  heroMax: string;
  /** Hero title size as a percentage of the hero's inner width; the smaller of this and `heroMax` wins. */
  heroFit: number;
  regions: HomeRegions;
  ctaSurface: CtaSurface;
  ctaPlacement: CtaPlacement;
  updateRule: UpdateRule;
  heroTone: { color: HeroToneColor; style: HeroToneStyle };
  asideHeading: AsideHeading;
};

export type WordmarkSlots = {
  font: string;
  weight: string;
  case: TextCase;
  letterSpacing: string;
  twoTone: TwoToneMethod;
  /** Colour of the second word (`colour`, `colourItalic`) or of the full stop (`stop`); still required when unused. */
  toneColor: WordmarkToneColor;
};

export type ShapeSlots = {
  radiusSm: string;
  radiusMd: string;
  radiusLg: string;
  buttonShape: ButtonShape;
  borderWidth: string;
  ruleStyle: RuleStyle;
};

export type NavigationSlots = {
  activeTab: NavTreatment;
  /** Colour of the active underline, or the fill of the active pill (must be text, primary or accent for pills). */
  activeColor: NavActiveColor;
  font: string;
  case: TextCase;
  size: string;
};

export const ROOM_RING_WIDTHS = [0, 1, 2, 3] as const;
export const ROOM_RING_COLORS = ["rule", "ruleStrong", "text"] as const;
export const ROOM_DEPTHS = ["none", "soft", "glow"] as const;
export const ROOM_DROP_RANGE = { min: 0, max: 6 } as const;
export const ROOM_TITLE_FACES = ["work", "label", "display"] as const;
export const ROOM_TAB_EDGES = [
  "flat",
  "keyline",
  "double",
  "ring",
  "drop",
  "lift"
] as const;

/** Composition of the draft room. Components read the derived `--brand-room-*` properties, never these enums. */
export type RoomSlots = {
  /** Font of pills, rail rows, numbers and every label in the room. Family must be in ROOM_WORK_FONTS. */
  workFont: string;
  /** Voice of rail titles and the header tab's fixed status words. */
  titleFace: (typeof ROOM_TITLE_FACES)[number];
  edge: {
    ring: (typeof ROOM_RING_WIDTHS)[number];
    ringColor: (typeof ROOM_RING_COLORS)[number];
    /** Hard downward offset in px; 0 unless ring is at least 1. */
    drop: number;
    depth: (typeof ROOM_DEPTHS)[number];
  };
  /** Edge of the header tab. `ring` and `drop` take their width and colour from `edge`. */
  tabEdge: (typeof ROOM_TAB_EDGES)[number];
};

export type BrandDefinition = {
  id: BrandId;
  /** The brand's one mode: the base of its primary mode in BRAND_CATALOG. */
  mode: Mode;
  colors: ColorSlots;
  shadows: ShadowSlots;
  roles: RoleSlots;
  type: TypeSlots;
  /** Font files this brand needs; see fontCatalog.ts. */
  fonts: FontSlots;
  wordmark: WordmarkSlots;
  shape: ShapeSlots;
  navigation: NavigationSlots;
  decorations: Record<Decoration, boolean>;
  home: HomeSlots;
  room: RoomSlots;
};
