import type { BrandDefinition, ColorSlots, RoleSlots, ShadowSlots } from "./contract";
import { ARCHIVO, BARLOW, INSTRUMENT } from "./stacks";

// A film festival programme: white and laurel green, flat tiles, heavy Archivo
// titles, generous corners. Values follow
// docs/design/prescriptions/02-brand-tokens.md (3.8).
const light: ColorSlots = {
  page: "#ffffff",
  surface: "#f5f5f2",
  raised: "#f5f5f2",
  sunken: "#ecebe6",
  text: "#0e0e0e",
  muted: "#5f5e58",
  faint: "#c3c3c3",
  rule: "#dedcd4",
  ruleStrong: "#868686",
  primary: "#1f6b4a",
  onPrimary: "#ffffff",
  accent: "#1f6b4a",
  link: "#1f6b4a",
  linkHover: "#134631",
  focusRing: "#0e0e0e"
};

// Flat tiles: the raised fill is the edge. Floating layers get a grey ring, no blur.
const lightShadows: ShadowSlots = {
  card: "0 0 0 0 transparent",
  raised: "0 0 0 0 transparent",
  overlay: "0 0 0 1px #868686",
  hero: "0 0 0 0 transparent"
};

// The hero is a near-black panel with white ink; the gold full stop reads on it.
const roles: RoleSlots = {
  heroPanel: { panel: "#181816", ink: "#f5f5f2", muted: "#a6a59e", tone: "#e2c25a" },
  invertedIconPage: "#0e0e0e",
  invertedIconText: "#f5f5f2",
  neutralFocusRing: "#0e0e0e"
};

export const festival: BrandDefinition = {
  id: "festival",
  mode: "light",
  colors: light,
  shadows: lightShadows,
  roles,
  type: {
    displayFont: ARCHIVO,
    bodyFont: INSTRUMENT,
    numeralFont: BARLOW,
    labelFont: ARCHIVO,
    labelCase: "none",
    labelLetterSpacing: "0em",
    displayWeight: "800",
    displayCase: "none",
    displayTracking: "normal",
    heroTracking: "normal",
    displayWordSpacing: "normal",
    h1Size: "38px",
    h2Size: "28px",
    h3Size: "20px",
    bodySize: "14px",
    accentFont: INSTRUMENT,
    accentStyle: "normal"
  },
  fonts: {
    faces: [
      { family: "Archivo", weights: [400, 500, 600, 700, 800, 900], styles: ["normal"] },
      { family: "Instrument Sans", weights: [400, 500, 600, 700], styles: ["normal"] },
      { family: "Barlow Condensed", weights: [700], styles: ["normal"] }
    ],
    preload: {
      display: { family: "Archivo", weight: 800, style: "normal" },
      body: { family: "Instrument Sans", weight: 400, style: "normal" }
    }
  },
  wordmark: {
    font: ARCHIVO,
    weight: "900",
    case: "none",
    letterSpacing: "-0.03em",
    twoTone: "stop",
    toneColor: "gold"
  },
  shape: {
    radiusSm: "12px",
    radiusMd: "16px",
    radiusLg: "20px",
    buttonShape: "pill",
    borderWidth: "1px",
    ruleStyle: "solid"
  },
  navigation: {
    activeTab: "pill",
    activeColor: "text",
    font: ARCHIVO,
    case: "none",
    size: "15px"
  },
  decorations: {
    doubleRules: false,
    offsetShadow: false,
    frameBorders: false,
    greasePencil: false
  },
  home: {
    placement: "column",
    heroSurface: "darkPanel",
    heroAlign: "start",
    heroMax: "64px",
    heroFit: 19,
    regions: "cards",
    ctaSurface: "primary",
    ctaPlacement: "aside",
    updateRule: "none",
    heroTone: { color: "wordmark", style: "normal" },
    asideHeading: "title"
  },
  room: {
    workFont: INSTRUMENT,
    titleFace: "label",
    edge: { ring: 0, ringColor: "rule", drop: 0, depth: "none" },
    tabEdge: "flat"
  }
};
