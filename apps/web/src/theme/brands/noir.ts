import type { BrandDefinition, ColorSlots, RoleSlots, ShadowSlots } from "./contract";
import { BARLOW, BODONI, INTER } from "./stacks";

// A title card: black and white, condensed uppercase type, square edges. Values
// follow docs/design/prescriptions/02-brand-tokens.md (3.6).
const dark: ColorSlots = {
  page: "#0b0b0b",
  surface: "#161616",
  raised: "#161616",
  sunken: "#202020",
  text: "#f2f2f2",
  muted: "#a3a3a3",
  faint: "#454545",
  rule: "#2e2e2e",
  ruleStrong: "#6c6c6c",
  primary: "#f2f2f2",
  onPrimary: "#0b0b0b",
  accent: "#c9ccd1",
  link: "#f2f2f2",
  linkHover: "#c9ccd1",
  focusRing: "#f2f2f2"
};

const darkShadows: ShadowSlots = {
  card: "0 0 0 1px #2e2e2e",
  raised: "0 0 0 1px #6c6c6c",
  overlay: "0 0 0 1px #6c6c6c",
  hero: "0 0 0 0 transparent"
};

// An open hero (no panel); the inverted icon is the page's own black and white.
const roles: RoleSlots = {
  heroPanel: null,
  invertedIconPage: "#0b0b0b",
  invertedIconText: "#f2f2f2",
  neutralFocusRing: "#f2f2f2"
};

export const noir: BrandDefinition = {
  id: "noir",
  mode: "dark",
  colors: dark,
  shadows: darkShadows,
  roles,
  type: {
    displayFont: BARLOW,
    bodyFont: INTER,
    numeralFont: BARLOW,
    labelFont: INTER,
    labelCase: "uppercase",
    labelLetterSpacing: "0.12em",
    displayWeight: "700",
    displayCase: "uppercase",
    displayTracking: "normal",
    heroTracking: "0.01em",
    displayWordSpacing: "normal",
    h1Size: "40px",
    h2Size: "32px",
    h3Size: "22px",
    bodySize: "14px",
    accentFont: BODONI,
    accentStyle: "italic"
  },
  fonts: {
    faces: [
      { family: "Barlow Condensed", weights: [600, 700], styles: ["normal"] },
      { family: "Inter", weights: [400, 500, 600, 700], styles: ["normal"] },
      { family: "Bodoni Moda", weights: [400], styles: ["italic"] }
    ],
    preload: {
      display: { family: "Barlow Condensed", weight: 700, style: "normal" },
      body: { family: "Inter", weight: 400, style: "normal" }
    }
  },
  wordmark: {
    font: BARLOW,
    weight: "700",
    case: "uppercase",
    letterSpacing: "0.02em",
    twoTone: "colour",
    toneColor: "gold"
  },
  shape: {
    radiusSm: "0",
    radiusMd: "0",
    radiusLg: "0",
    buttonShape: "square",
    borderWidth: "1px",
    ruleStyle: "solid"
  },
  navigation: {
    activeTab: "underline",
    activeColor: "text",
    font: BARLOW,
    case: "uppercase",
    size: "20px"
  },
  decorations: {
    doubleRules: false,
    offsetShadow: false,
    frameBorders: false,
    greasePencil: false
  },
  home: {
    placement: "masthead",
    heroSurface: "open",
    heroAlign: "start",
    heroMax: "148px",
    heroFit: 24,
    regions: "open",
    ctaSurface: "card",
    ctaPlacement: "aside",
    updateRule: "none",
    heroTone: { color: "wordmark", style: "normal" },
    asideHeading: "title"
  },
  room: {
    workFont: INTER,
    titleFace: "display",
    edge: { ring: 1, ringColor: "rule", drop: 0, depth: "none" },
    tabEdge: "double"
  }
};
