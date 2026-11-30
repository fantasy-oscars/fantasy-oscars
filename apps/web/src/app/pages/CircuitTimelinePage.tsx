import { useParams } from "react-router-dom";
import { useCircuitTimelineOrchestration } from "@/orchestration/circuitTimeline";
import { CircuitTimelineScreen } from "@/features/circuitLeagues/screens/CircuitTimelineScreen";

export function CircuitTimelinePage() {
  const { fullSeasonId: circuitLeagueId } = useParams();
  const o = useCircuitTimelineOrchestration({ circuitLeagueId: Number(circuitLeagueId) });
  return <CircuitTimelineScreen view={o.view} />;
}
