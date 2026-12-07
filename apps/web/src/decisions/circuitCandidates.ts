import { includesNormalized } from "@fantasy-oscars/shared";
import type { CircuitCandidate } from "../lib/types";

export type CircuitCandidateSort = "category" | "film" | "performer" | "points" | "team";
export type CircuitCandidateDirection = "asc" | "desc";
export type CircuitCandidateOwnership = "all" | "current" | "not_held";
export type CircuitCandidatePoints = "all" | "positive" | "zero";

export type CircuitCandidateFilters = {
  category: string;
  search: string;
  team: string;
  ownership: CircuitCandidateOwnership;
  points: CircuitCandidatePoints;
  sort: CircuitCandidateSort;
  direction: CircuitCandidateDirection;
};

export const DEFAULT_CIRCUIT_CANDIDATE_FILTERS: CircuitCandidateFilters = {
  category: "",
  search: "",
  team: "all",
  ownership: "all",
  points: "all",
  sort: "points",
  direction: "desc"
};

const sorts = new Set<CircuitCandidateSort>([
  "category",
  "film",
  "performer",
  "points",
  "team"
]);
const ownerships = new Set<CircuitCandidateOwnership>(["all", "current", "not_held"]);
const pointFilters = new Set<CircuitCandidatePoints>(["all", "positive", "zero"]);
const directions = new Set<CircuitCandidateDirection>(["asc", "desc"]);

function oneOf<T extends string>(raw: string | null, values: Set<T>, fallback: T): T {
  for (const value of values) {
    if (raw === value) return value;
  }
  return fallback;
}

function ownershipFilter(raw: string | null): CircuitCandidateOwnership {
  if (raw === "former" || raw === "never") return "not_held";
  return oneOf(raw, ownerships, DEFAULT_CIRCUIT_CANDIDATE_FILTERS.ownership);
}

export function parseCircuitCandidateFilters(
  params: URLSearchParams
): CircuitCandidateFilters {
  const defaults = DEFAULT_CIRCUIT_CANDIDATE_FILTERS;
  return {
    category: params.get("category") ?? defaults.category,
    search: params.get("q") ?? defaults.search,
    team: params.get("team") ?? defaults.team,
    ownership: ownershipFilter(params.get("ownership")),
    points: oneOf(params.get("points"), pointFilters, defaults.points),
    sort: oneOf(params.get("sort"), sorts, defaults.sort),
    direction: oneOf(params.get("direction"), directions, defaults.direction)
  };
}

export function circuitCandidateFilterParams(
  filters: CircuitCandidateFilters
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.search.trim()) params.set("q", filters.search);
  if (filters.team !== "all") params.set("team", filters.team);
  if (filters.ownership !== "all") params.set("ownership", filters.ownership);
  if (filters.points !== "all") params.set("points", filters.points);
  if (filters.sort !== "points") params.set("sort", filters.sort);
  if (filters.direction !== "desc" || filters.sort !== "points") {
    params.set("direction", filters.direction);
  }
  return params;
}

export function hasActiveCircuitCandidateFilters(
  filters: CircuitCandidateFilters
): boolean {
  return (
    filters.category !== "" ||
    filters.search.trim() !== "" ||
    filters.team !== "all" ||
    filters.ownership !== "all" ||
    filters.points !== "all"
  );
}

const compareText = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: "base" });

function compareCandidate(
  a: CircuitCandidate,
  b: CircuitCandidate,
  sort: CircuitCandidateSort,
  direction: CircuitCandidateDirection
) {
  const primary = (() => {
    switch (sort) {
      case "category":
        return compareText(a.category.name, b.category.name);
      case "film":
        return compareText(a.film.title, b.film.title);
      case "performer":
        return compareText(a.performer?.name ?? "", b.performer?.name ?? "");
      case "points":
        return a.points - b.points;
      case "team":
        return compareText(a.owner?.username ?? "", b.owner?.username ?? "");
    }
  })();
  const orderedPrimary = direction === "asc" ? primary : -primary;
  if (orderedPrimary !== 0) return orderedPrimary;
  return (
    compareText(a.category.name, b.category.name) ||
    compareText(a.film.title, b.film.title) ||
    compareText(a.performer?.name ?? "", b.performer?.name ?? "") ||
    a.key.localeCompare(b.key)
  );
}

export function filterAndSortCircuitCandidates(
  candidates: readonly CircuitCandidate[],
  filters: CircuitCandidateFilters
): CircuitCandidate[] {
  return candidates
    .filter((candidate) => {
      if (filters.category && String(candidate.category.id) !== filters.category)
        return false;
      if (
        !includesNormalized(
          `${candidate.film.title} ${candidate.performer?.name ?? ""}`,
          filters.search
        )
      ) {
        return false;
      }
      if (filters.team === "none" && candidate.owner) return false;
      if (
        filters.team !== "all" &&
        filters.team !== "none" &&
        String(candidate.owner?.user_id ?? "") !== filters.team
      ) {
        return false;
      }
      if (filters.ownership === "current" && candidate.ownership_status !== "CURRENT") {
        return false;
      }
      if (filters.ownership === "not_held" && candidate.ownership_status === "CURRENT") {
        return false;
      }
      if (filters.points === "positive" && candidate.points <= 0) return false;
      if (filters.points === "zero" && candidate.points !== 0) return false;
      return true;
    })
    .sort((a, b) => compareCandidate(a, b, filters.sort, filters.direction));
}
