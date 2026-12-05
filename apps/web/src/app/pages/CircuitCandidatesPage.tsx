import { useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  circuitCandidateFilterParams,
  parseCircuitCandidateFilters,
  type CircuitCandidateFilters
} from "@/decisions/circuitCandidates";
import { useCircuitCandidatesOrchestration } from "@/orchestration/circuitStandings";
import { CircuitCandidatesScreen } from "@/features/circuitLeagues/screens/CircuitCandidatesScreen";

export function CircuitCandidatesPage() {
  const { fullSeasonId } = useParams();
  const [search, setSearch] = useSearchParams();
  const filters = parseCircuitCandidateFilters(search);
  const { view } = useCircuitCandidatesOrchestration({
    circuitLeagueId: Number(fullSeasonId)
  });
  const onFiltersChange = useCallback(
    (next: CircuitCandidateFilters, replace = false) =>
      setSearch(circuitCandidateFilterParams(next), { replace }),
    [setSearch]
  );
  return (
    <CircuitCandidatesScreen
      view={view}
      filters={filters}
      onFiltersChange={onFiltersChange}
    />
  );
}
