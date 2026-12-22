import { describe, expect, it } from "vitest";
import { shuffle } from "../../../src/domain/shuffle.js";

function seeded(seed: number) {
  // mulberry32: small deterministic generator for tests.
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("shuffle", () => {
  it("returns a permutation of the input", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input, seeded(1));
    expect(out).toHaveLength(input.length);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });

  it("does not mutate its input", () => {
    const input = Object.freeze([1, 2, 3, 4, 5]);
    const out = shuffle(input, seeded(2));
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(out).not.toBe(input);
  });

  it("is deterministic for a seeded source", () => {
    const input = [1, 2, 3, 4, 5, 6];
    expect(shuffle(input, seeded(42))).toEqual(shuffle(input, seeded(42)));
  });

  it("handles empty and single-element arrays", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle([7])).toEqual([7]);
  });

  it("is roughly uniform over all permutations of a small array", () => {
    const random = seeded(7);
    const runs = 60_000;
    const counts = new Map<string, number>();
    for (let i = 0; i < runs; i += 1) {
      const key = shuffle([1, 2, 3], random).join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    const expected = runs / 6;
    for (const count of counts.values()) {
      expect(Math.abs(count - expected) / expected).toBeLessThan(0.05);
    }
  });
});
