/*
 * Circuit category icon strings. Pure: no IO.
 *
 * An icon value is a base icon code plus optional modifiers, joined by colons:
 * `person` or `person:inverted`. The base code names a row in the icon table
 * (checked by the caller); the modifiers are fixed here. Today the only
 * modifier is `inverted`, which is stored as `icon_variant = 'inverted'`
 * (no modifier is `'default'`) and drawn as ceremonies draw it.
 */

export const CIRCUIT_ICON_MODIFIERS = ["inverted"] as const;
export type CircuitIconModifier = (typeof CIRCUIT_ICON_MODIFIERS)[number];

export type CircuitIconVariant = "default" | "inverted";

export type ParsedCircuitIcon =
  | { ok: true; base: string; modifiers: CircuitIconModifier[] }
  | { ok: false; message: string };

const BASE_CODE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

const MALFORMED = "That icon doesn't look right";

function isModifier(value: string): value is CircuitIconModifier {
  return (CIRCUIT_ICON_MODIFIERS as readonly string[]).includes(value);
}

/** Splits an icon string into its base code and modifiers, or says why not. */
export function parseCircuitIcon(value: unknown): ParsedCircuitIcon {
  if (typeof value !== "string") return { ok: false, message: MALFORMED };
  const [base, ...rest] = value.split(":");
  if (!base || !BASE_CODE.test(base)) return { ok: false, message: MALFORMED };
  const modifiers: CircuitIconModifier[] = [];
  for (const part of rest) {
    if (!part) return { ok: false, message: MALFORMED };
    if (!isModifier(part)) {
      return { ok: false, message: `Unknown icon modifier "${part.slice(0, 40)}"` };
    }
    if (modifiers.includes(part)) return { ok: false, message: MALFORMED };
    modifiers.push(part);
  }
  return { ok: true, base, modifiers };
}

/** The `icon_variant` value a set of modifiers is stored as. */
export function circuitIconVariant(
  modifiers: readonly CircuitIconModifier[]
): CircuitIconVariant {
  return modifiers.includes("inverted") ? "inverted" : "default";
}

/** The icon string for a stored base code and `icon_variant`. */
export function formatCircuitIcon(base: string, variant: string): string {
  return variant === "inverted" ? `${base}:inverted` : base;
}
