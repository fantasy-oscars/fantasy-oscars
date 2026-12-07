import { describe, expect, it } from "vitest";
import type { CircuitCandidate } from "../../../src/lib/types";
import {
  circuitCandidateFilterParams,
  DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
  filterAndSortCircuitCandidates,
  hasActiveCircuitCandidateFilters,
  parseCircuitCandidateFilters
} from "../../../src/decisions/circuitCandidates";

function candidate(key: string, input: Partial<CircuitCandidate> = {}): CircuitCandidate {
  return {
    key,
    category: { id: 1, name: "Acting", kind: "ACTING" },
    film: { tmdb_id: 1, title: key, release_year: 2026, poster_url: null },
    performer: null,
    points: 0,
    owner: null,
    ownership_status: "NEVER",
    score_breakdown: [],
    ...input
  };
}

describe("Circuit candidate filters", () => {
  it("round-trips non-default state and omits defaults", () => {
    const state = {
      ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
      category: "3",
      search: "  Wildwood ",
      team: "12",
      ownership: "not_held" as const,
      points: "positive" as const,
      sort: "film" as const,
      direction: "asc" as const
    };
    const params = circuitCandidateFilterParams(state);
    expect(parseCircuitCandidateFilters(params)).toEqual({
      ...state
    });
    expect(
      circuitCandidateFilterParams(DEFAULT_CIRCUIT_CANDIDATE_FILTERS).toString()
    ).toBe("");
  });

  it("ignores unknown sort and filter values", () => {
    const params = new URLSearchParams(
      "sort=unsupported&direction=up&ownership=other&points=lots"
    );
    expect(parseCircuitCandidateFilters(params)).toEqual(
      DEFAULT_CIRCUIT_CANDIDATE_FILTERS
    );
  });

  it("maps legacy former and never ownership filters to Not held", () => {
    expect(
      parseCircuitCandidateFilters(new URLSearchParams("ownership=former")).ownership
    ).toBe("not_held");
    expect(
      parseCircuitCandidateFilters(new URLSearchParams("ownership=never")).ownership
    ).toBe("not_held");
  });

  it("filters by category, film or performer, team, ownership and points", () => {
    const rows = [
      candidate("film", {
        category: { id: 1, name: "Acting", kind: "ACTING" },
        film: { tmdb_id: 1, title: "Wildwood", release_year: 2026, poster_url: null },
        performer: { tmdb_id: 11, name: "Nikki" },
        points: 2,
        owner: { user_id: 12, username: "alex", avatar_key: "fox" },
        ownership_status: "CURRENT"
      }),
      candidate("film-2", {
        category: { id: 2, name: "Picture", kind: "FILM" },
        film: { tmdb_id: 2, title: "Another Film", release_year: 2025, poster_url: null },
        points: 0,
        ownership_status: "FORMER"
      }),
      candidate("film-3", {
        category: { id: 2, name: "Picture", kind: "FILM" },
        film: { tmdb_id: 3, title: "Never Held", release_year: 2025, poster_url: null },
        points: 0,
        ownership_status: "NEVER"
      })
    ];
    expect(
      filterAndSortCircuitCandidates(rows, {
        ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
        search: "nikki",
        team: "12",
        ownership: "current",
        points: "positive"
      }).map((row) => row.key)
    ).toEqual(["film"]);
    expect(
      filterAndSortCircuitCandidates(rows, {
        ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
        category: "2",
        team: "none",
        ownership: "not_held",
        points: "zero"
      }).map((row) => row.key)
    ).toEqual(["film-2", "film-3"]);
  });

  it("matches the search text regardless of case and accents", () => {
    const rows = [
      candidate("cruz", {
        performer: { tmdb_id: 955, name: "Penélope Cruz" }
      }),
      candidate("other")
    ];
    expect(
      filterAndSortCircuitCandidates(rows, {
        ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
        search: "PENELOPE"
      }).map((row) => row.key)
    ).toEqual(["cruz"]);
  });

  it("sorts points descending by default and uses deterministic ties", () => {
    const rows = [
      candidate("z", {
        film: { tmdb_id: 2, title: "Zulu", release_year: null, poster_url: null },
        points: 3
      }),
      candidate("a", {
        film: { tmdb_id: 1, title: "Alpha", release_year: null, poster_url: null },
        points: 3
      }),
      candidate("b", { points: 1 })
    ];
    expect(
      filterAndSortCircuitCandidates(rows, DEFAULT_CIRCUIT_CANDIDATE_FILTERS).map(
        (row) => row.key
      )
    ).toEqual(["a", "z", "b"]);
  });

  it("does not show Clear filters for sorting alone", () => {
    expect(
      hasActiveCircuitCandidateFilters({
        ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
        sort: "film",
        direction: "asc"
      })
    ).toBe(false);
    expect(
      hasActiveCircuitCandidateFilters({
        ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
        search: "Wildwood"
      })
    ).toBe(true);
  });
});
