import type { BrandDefinition, ColorSlots, RoleSlots, ShadowSlots } from "./contract";
import { DMSANS, FRAUNCES, PLAYFAIR } from "./stacks";

// A three-strip Technicolor poster: cream and cherry, heavy Fraunces titles,
// thick ink outlines with an offset shadow. Values follow
// docs/design/prescriptions/02-brand-tokens.md (3.9).
const light: ColorSlots = {
  page: "#fff6e5",
  surface: "#fbe9c9",
  raised: "#fffdf7",
  sunken: "#fbe9c9",
  text: "#2a1a12",
  muted: "#6e5443",
  faint: "#c9a97a",
  rule: "#edd3a6",
  ruleStrong: "#908477",
  primary: "#c8243b",
  onPrimary: "#fff6e5",
  accent: "#0c6e6e",
  link: "#b01f34",
  linkHover: "#7e1626",
  focusRing: "#2a1a12"
};

// The card edge is a 2 px ink outline plus a 5 px offset; hover lifts the offset to 7 px.
const lightShadows: ShadowSlots = {
  card: "0 0 0 2px #2a1a12, 0 5px 0 2px #2a1a12",
  raised: "0 0 0 2px #2a1a12, 0 7px 0 2px #2a1a12",
  overlay: "0 0 0 2px #2a1a12, 0 5px 0 2px #2a1a12",
  hero: "0 0 0 2px #2a1a12, 0 5px 0 2px #2a1a12"
};

// The hero is a teal panel with cream ink. No teal tone reads on it, so the
// second word takes the ink (heroTone "accent" then makes it gold).
const roles: RoleSlots = {
  heroPanel: {
    panel: "#0c6e6e",
    ink: "#fff6e5",
    muted: "rgba(255, 246, 229, 0.9)",
    tone: null
  },
  invertedIconPage: "#1e1210",
  invertedIconText: "#fff1dc",
  neutralFocusRing: "#2a1a12"
};

export const technicolor: BrandDefinition = {
  id: "technicolor",
  mode: "light",
  colors: light,
  shadows: lightShadows,
  roles,
  type: {
    displayFont: FRAUNCES,
    bodyFont: DMSANS,
    numeralFont: FRAUNCES,
    labelFont: FRAUNCES,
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
    accentFont: PLAYFAIR,
    accentStyle: "italic"
  },
  fonts: {
    faces: [
      { family: "Fraunces", weights: [400, 600, 700, 800, 900], styles: ["normal"] },
      { family: "DM Sans", weights: [400, 500, 600, 700], styles: ["normal"] },
      { family: "Playfair Display", weights: [400], styles: ["italic"] }
    ],
    preload: {
      display: { family: "Fraunces", weight: 800, style: "normal" },
      body: { family: "DM Sans", weight: 400, style: "normal" }
    }
  },
  wordmark: {
    font: FRAUNCES,
    weight: "900",
    case: "none",
    letterSpacing: "normal",
    twoTone: "colour",
    toneColor: "accent"
  },
  shape: {
    radiusSm: "12px",
    radiusMd: "18px",
    radiusLg: "24px",
    buttonShape: "rounded",
    borderWidth: "2px",
    ruleStyle: "solid"
  },
  navigation: {
    activeTab: "pill",
    activeColor: "primary",
    font: DMSANS,
    case: "none",
    size: "15px"
  },
  decorations: {
    doubleRules: false,
    offsetShadow: true,
    frameBorders: false,
    greasePencil: false
  },
  home: {
    placement: "masthead",
    heroSurface: "accentPanel",
    heroAlign: "center",
    heroMax: "84px",
    heroFit: 18.5,
    regions: "cards",
    ctaSurface: "card",
    ctaPlacement: "aside",
    updateRule: "none",
    heroTone: { color: "accent", style: "normal" },
    asideHeading: "title"
  },
  room: {
    workFont: DMSANS,
    titleFace: "display",
    edge: { ring: 2, ringColor: "text", drop: 5, depth: "none" },
    tabEdge: "drop"
  }
};
