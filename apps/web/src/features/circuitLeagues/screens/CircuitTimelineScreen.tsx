import { Link } from "react-router-dom";
import { Button } from "@ui";
import type { CircuitTimelineView } from "@/orchestration/circuitTimeline";
import { circuitLeagueTimelineInput } from "@/decisions/circuitLeagueSchedule";
import { circuitLeaguePath } from "@/lib/routes";
import { StandardCard } from "@/primitives";
import {
  CircuitTimeline,
  type CircuitTimelineCopy
} from "@/shared/circuit/CircuitTimeline";
import {
  CircuitPageError,
  CircuitPageFrame,
  CircuitPageSkeleton
} from "@/features/circuitLeagues/ui/CircuitPageFrame";

const TIMELINE_COPY: CircuitTimelineCopy = {
  intro:
    "Scoring days on the left. On the right, the add/drop windows they open. Windows resolve at midnight Pacific time after their last day.",
  windowsHeading: "Add/drop windows",
  noDates: "No dates yet. They appear once the ceremonies have them."
};

export function CircuitTimelineScreen(props: { view: CircuitTimelineView }) {
  const { view } = props;
  if (view.state === "loading") return <CircuitPageSkeleton label="Loading timeline" />;
  if (view.state === "error") {
    return (
      <CircuitPageError
        title="Timeline"
        notFound={view.notFound}
        message={view.message}
        requestId={view.requestId}
      />
    );
  }
  const { detail } = view;
  const link = {
    leagueId: detail.league.id,
    leagueName: detail.league.name,
    circuitLeagueId: detail.circuit_league.id
  };
  const timeline = circuitLeagueTimelineInput(detail.events);
  return (
    <CircuitPageFrame
      title="Timeline"
      subtitle={`${detail.circuit?.name ?? "Season"} · ${detail.league.name}`}
      actions={
        <Button component={Link} to={circuitLeaguePath(link)} variant="outline">
          Back to season
        </Button>
      }
    >
      <StandardCard>
        <CircuitTimeline
          ceremonies={timeline.ceremonies}
          occasions={timeline.occasions}
          windows={detail.waiver_windows}
          copy={TIMELINE_COPY}
        />
      </StandardCard>
    </CircuitPageFrame>
  );
}
