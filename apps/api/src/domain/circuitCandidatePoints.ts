import { instantOfDay, type ScoringOccasionKind } from "./circuit.js";
import { roundPoints } from "./circuitScoring.js";

export type CircuitCandidateIdentity = {
  circuit_category_id: number;
  film_tmdb_id: number;
  person_tmdb_id: number | null;
};

export type CircuitCandidateScoringFact = CircuitCandidateIdentity & {
  ceremony_id: number;
  ceremony_name: string | null;
  circuit_event_id: number;
  nominations_on: string | null;
  results_on: string | null;
  is_winner: boolean;
};

export type CircuitCandidateScoringMatrix = {
  nomination_points: number;
  win_bonus_points: number;
  event_weights: ReadonlyMap<number, number>;
  category_weights: ReadonlyMap<number, number>;
};

export type CircuitCandidatePointLine = {
  candidate_key: string;
  ceremony_id: number;
  ceremony_name: string | null;
  kind: ScoringOccasionKind;
  points: number;
};

export function circuitCandidateKey(identity: CircuitCandidateIdentity): string {
  return `${identity.circuit_category_id}:${identity.film_tmdb_id}:${identity.person_tmdb_id ?? ""}`;
}

function isResolved(date: string | null, now: Date): date is string {
  return date !== null && instantOfDay(date).getTime() <= now.getTime();
}

/** Points each official candidate would have generated, without requiring ownership. */
export function circuitCandidatePoints(
  facts: readonly CircuitCandidateScoringFact[],
  matrix: CircuitCandidateScoringMatrix,
  now: Date
): CircuitCandidatePointLine[] {
  const lines = new Map<string, CircuitCandidatePointLine>();

  for (const fact of facts) {
    const eventWeight = matrix.event_weights.get(fact.circuit_event_id);
    if (eventWeight === undefined) continue;
    const categoryWeight = matrix.category_weights.get(fact.circuit_category_id) ?? 1;
    const candidate_key = circuitCandidateKey(fact);
    const occasions: Array<{
      kind: ScoringOccasionKind;
      date: string | null;
      base: number;
    }> = [
      {
        kind: "NOMINATION",
        date: fact.nominations_on,
        base: matrix.nomination_points
      }
    ];
    if (fact.is_winner) {
      occasions.push({
        kind: "WIN",
        date: fact.results_on,
        base: matrix.win_bonus_points
      });
    }

    for (const occasion of occasions) {
      if (!isResolved(occasion.date, now)) continue;
      const key = `${candidate_key}:${fact.ceremony_id}:${occasion.kind}`;
      if (lines.has(key)) continue;
      lines.set(key, {
        candidate_key,
        ceremony_id: fact.ceremony_id,
        ceremony_name: fact.ceremony_name,
        kind: occasion.kind,
        points: roundPoints(occasion.base * categoryWeight * eventWeight)
      });
    }
  }

  return [...lines.values()];
}
