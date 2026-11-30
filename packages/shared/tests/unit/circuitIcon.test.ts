import { describe, expect, it } from "vitest";
import {
  circuitIconVariant,
  formatCircuitIcon,
  parseCircuitIcon
} from "../../src/circuitIcon.js";

describe("parseCircuitIcon", () => {
  it("reads a base code with no modifiers", () => {
    expect(parseCircuitIcon("person")).toEqual({
      ok: true,
      base: "person",
      modifiers: []
    });
    expect(parseCircuitIcon("audit-icon_2")).toMatchObject({
      ok: true,
      base: "audit-icon_2"
    });
  });

  it("reads the inverted modifier", () => {
    expect(parseCircuitIcon("person:inverted")).toEqual({
      ok: true,
      base: "person",
      modifiers: ["inverted"]
    });
  });

  it("rejects an unknown modifier, naming it", () => {
    const parsed = parseCircuitIcon("person:sparkly");
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.message).toContain("sparkly");
  });

  it.each([
    "",
    " ",
    ":",
    ":inverted",
    "person:",
    "person::inverted",
    "person:inverted:",
    "person:inverted:inverted",
    "person inverted",
    " person",
    "person:Inverted",
    "-person",
    "pers/on"
  ])("rejects the malformed string %j", (value) => {
    expect(parseCircuitIcon(value).ok).toBe(false);
  });

  it.each([null, undefined, 7, {}, ["person"]])("rejects the non-string %j", (value) => {
    expect(parseCircuitIcon(value).ok).toBe(false);
  });
});

describe("icon variants", () => {
  it("stores the inverted modifier as the inverted variant", () => {
    expect(circuitIconVariant([])).toBe("default");
    expect(circuitIconVariant(["inverted"])).toBe("inverted");
  });

  it("formats a stored icon back into its string", () => {
    expect(formatCircuitIcon("person", "default")).toBe("person");
    expect(formatCircuitIcon("person", "inverted")).toBe("person:inverted");
  });
});
