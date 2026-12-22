import { describe, expect, it } from "vitest";
import { BRAND_DEFINITIONS, MODES } from "@/theme/brands";
import { colorChannels } from "@/theme/brands/css";

/**
 * Button contrast over all 14 palettes (docs/design/prescriptions/dark-mode-button-contrast.md,
 * section 9). Every primary state has a constant 1 px `muted` edge, and a disabled button
 * is a dashed `muted` outline with a `muted` label, on whatever it sits on. So `muted`
 * must reach 3.0 as an edge and 4.5 as a label on page, surface, raised, sunken and the
 * draft card (`.dr-card`: text at 3 % over the page); the primary label must reach 4.5
 * on the primary fill.
 */

type Rgb = [number, number, number];

const EDGE_MIN = 3;
const LABEL_MIN = 4.5;

function rgb(value: string): Rgb {
  return colorChannels(value)
    .split(",")
    .map((c) => Number(c)) as Rgb;
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("button edge and label contrast", () => {
  for (const brand of BRAND_DEFINITIONS) {
    for (const mode of MODES) {
      if (!brand.modes[mode]) continue;
      it(`${brand.id} ${mode}`, () => {
        const { colors } = brand.modes[mode];
        const text = rgb(colors.text);
        const page = rgb(colors.page);
        const backgrounds: Record<string, Rgb> = {
          page,
          surface: rgb(colors.surface),
          raised: rgb(colors.raised),
          sunken: rgb(colors.sunken),
          draftCard: page.map((c, i) => Math.round(c * 0.97 + text[i]! * 0.03)) as Rgb
        };
        const muted = rgb(colors.muted);
        const low: string[] = [];
        for (const [name, bg] of Object.entries(backgrounds)) {
          const r = ratio(muted, bg);
          // The edge needs 3.0 and the disabled label 4.5, both in `muted`.
          if (r < EDGE_MIN) low.push(`edge on ${name}: ${r.toFixed(2)}`);
          if (r < LABEL_MIN) low.push(`disabled label on ${name}: ${r.toFixed(2)}`);
        }
        const onPrimary = ratio(rgb(colors.onPrimary), rgb(colors.primary));
        if (onPrimary < LABEL_MIN) low.push(`label on primary: ${onPrimary.toFixed(2)}`);
        expect(low).toEqual([]);
      });
    }
  }

  it("covers 14 palettes", () => {
    const count = BRAND_DEFINITIONS.reduce(
      (n, b) => n + MODES.filter((m) => b.modes[m]).length,
      0
    );
    expect(count).toBe(14);
  });
});
