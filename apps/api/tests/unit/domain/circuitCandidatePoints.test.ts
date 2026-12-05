import { describe, expect, it } from "vitest";
import {
  circuitCandidateKey,
  circuitCandidatePoints,
  type CircuitCandidateScoringFact
} from "../../../src/domain/circuitCandidatePoints.js";

const fact = (
  overrides: Partial<CircuitCandidateScoringFact> = {}
): CircuitCandidateScoringFact => ({
  circuit_category_id: 1,
  film_tmdb_id: 500,
  person_tmdb_id: 9,
  ceremony_id: 10,
  ceremony_name: "Awards",
  circuit_event_id: 3,
  nominations_on: "2026-01-21",
  results_on: "2026-03-14",
  is_winner: false,
  ...overrides
});

describe("circuitCandidatePoints", () => {
  it("calculates resolved candidate points with league weights once per occasion", () => {
    const points = circuitCandidatePoints(
      [fact(), fact(), fact({ is_winner: true })],
      {
        nomination_points: 1,
        win_bonus_points: 2,
        event_weights: new Map([[3, 2]]),
        category_weights: new Map([[1, 1.5]])
      },
      new Date("2026-04-01T00:00:00Z")
    );

    expect(points).toEqual([
      {
        candidate_key: "1:500:9",
        ceremony_id: 10,
        ceremony_name: "Awards",
        kind: "NOMINATION",
        points: 3
      },
      {
        candidate_key: "1:500:9",
        ceremony_id: 10,
        ceremony_name: "Awards",
        kind: "WIN",
        points: 6
      }
    ]);
  });

  it("does not score future, undated, or disabled occasions", () => {
    const points = circuitCandidatePoints(
      [
        fact({ nominations_on: "2027-01-21" }),
        fact({ nominations_on: null }),
        fact({ circuit_event_id: 99 })
      ],
      {
        nomination_points: 1,
        win_bonus_points: 2,
        event_weights: new Map([[3, 1]]),
        category_weights: new Map()
      },
      new Date("2026-12-01T00:00:00Z")
    );

    expect(points).toEqual([]);
  });

  it("keeps film-only and acting candidates distinct", () => {
    expect(
      circuitCandidateKey({
        circuit_category_id: 1,
        film_tmdb_id: 500,
        person_tmdb_id: null
      })
    ).not.toBe(
      circuitCandidateKey({
        circuit_category_id: 1,
        film_tmdb_id: 500,
        person_tmdb_id: 9
      })
    );
  });
});
