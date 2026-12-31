// The draft room's stress theme (docs/design/prescriptions/06, section 6.5): a brand
// definition at the far edge of every range the room contract allows. It exists only for
// the visual suite, which paints it over the default brand's page (and, in the dark
// scheme, over noir's) with `generateBrandCss`; it is not in BRAND_DEFINITIONS or
// BRAND_IDS and no production code reads it. Typing it as `BrandDefinition` makes the
// compiler demand every slot, so a new slot cannot be added to the contract without a
// stress value.
import type {
  BrandDefinition,
  ColorSlots,
  FontFamily,
  ShadowSlots
} from "../../../apps/web/src/theme/brands";
import { noir } from "../../../apps/web/src/theme/brands/noir";
import { refinedGold } from "../../../apps/web/src/theme/brands/refined-gold";
import { CINZEL } from "../../../apps/web/src/theme/brands/stacks";

/**
 * Montserrat is the widest face that passes the working-text width check but is
 * deliberately not in ROOM_WORK_FONTS, so it is not in FONT_CATALOG either; the pinned file
 * is `montserrat-latin.woff2` (see fetch-stress-font.mjs).
 */
export const MONTSERRAT = '"Montserrat", ui-sans-serif, system-ui, sans-serif';
const MONTSERRAT_FAMILY = "Montserrat" as string as FontFamily;

/** The card edge at ring 3, drop 6: hard layers in the ink colour, as the room's shadow is built. */
function stressShadows(colors: ColorSlots): ShadowSlots {
  const ink = colors.text;
  const card = `0 0 0 3px ${ink}, 0 6px 0 3px ${ink}`;
  return { card, raised: card, overlay: card, hero: card };
}

/** The stress brand, light: painted over the default brand's page (its one mode is light). */
export const stressBrand: BrandDefinition = {
  // Borrows the default brand's slug so the generated blocks match the page the suite
  // paints it on; the visual suite labels these runs `stress`.
  id: refinedGold.id,
  mode: "light",
  colors: refinedGold.colors,
  shadows: stressShadows(refinedGold.colors),
  roles: refinedGold.roles,
  type: {
    ...refinedGold.type,
    displayFont: CINZEL,
    bodyFont: MONTSERRAT,
    labelFont: MONTSERRAT,
    numeralFont: MONTSERRAT,
    displayWeight: "700"
  },
  fonts: {
    faces: [
      { family: "Cinzel", weights: [400, 700], styles: ["normal"] },
      { family: MONTSERRAT_FAMILY, weights: [400, 500, 600, 700], styles: ["normal"] }
    ],
    preload: {
      display: { family: "Cinzel", weight: 700, style: "normal" },
      body: { family: MONTSERRAT_FAMILY, weight: 400, style: "normal" }
    }
  },
  wordmark: refinedGold.wordmark,
  shape: {
    radiusSm: "12px",
    radiusMd: "20px",
    radiusLg: "28px",
    buttonShape: "rounded",
    borderWidth: "2px",
    ruleStyle: "double"
  },
  navigation: refinedGold.navigation,
  decorations: { ...refinedGold.decorations, doubleRules: true },
  home: refinedGold.home,
  room: {
    workFont: MONTSERRAT,
    titleFace: "display",
    // The tab's drop clamps to 4 here (7 minus the ring), so its lowest edge is 61 px.
    edge: { ring: 3, ringColor: "text", drop: 6, depth: "glow" },
    tabEdge: "drop"
  }
};

/**
 * A stress definition in the dark scheme. Every brand has one mode, so the default brand's
 * page cannot be painted dark: the dark pass paints over noir's page (the sweep's dark
 * page, SWEEP_BRANDS in matrix.ts), keeping the stress geometry and taking noir's palette.
 */
export function inDarkScheme(base: BrandDefinition): BrandDefinition {
  return {
    ...base,
    id: noir.id,
    mode: "dark",
    colors: noir.colors,
    shadows: stressShadows(noir.colors),
    roles: { ...base.roles, neutralFocusRing: noir.colors.text }
  };
}

/** The stress brand, dark: painted over noir's page. */
export const stressBrandDark: BrandDefinition = inDarkScheme(stressBrand);
