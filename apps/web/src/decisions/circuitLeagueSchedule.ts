import type { CircuitLeagueDetail } from "@/lib/types";
import type {
  TimelineCeremony,
  TimelineOccasion
} from "@/decisions/admin/circuitSchedule";

/*
 * The inputs of a season's timeline: the ceremonies of the events it scores
 * (a disabled event scores nothing and opens no window) and their dated
 * occasions, nominations first. A ceremony's missing date stays null, which
 * lists it as needing dates.
 */

export type CircuitLeagueTimelineInput = {
  ceremonies: TimelineCeremony[];
  occasions: TimelineOccasion[];
};

export function circuitLeagueTimelineInput(
  events: CircuitLeagueDetail["events"]
): CircuitLeagueTimelineInput {
  const ceremonies: TimelineCeremony[] = [];
  const occasions: TimelineOccasion[] = [];
  for (const event of events) {
    if (!event.enabled) continue;
    for (const c of event.ceremonies) {
      const base = { ceremony_id: c.id, ceremony_name: c.name, ceremony_code: c.code };
      ceremonies.push({
        ...base,
        event_name: event.name,
        event_is_group: event.is_group
      });
      occasions.push(
        { ...base, kind: "NOMINATION", date: c.nominations_on },
        { ...base, kind: "WIN", date: c.results_on }
      );
    }
  }
  return { ceremonies, occasions };
}

export type CircuitLeagueTab = "season" | "timeline";

export const CIRCUIT_LEAGUE_TABS: Array<{ value: CircuitLeagueTab; label: string }> = [
  { value: "season", label: "Season" },
  { value: "timeline", label: "Timeline" }
];

/** The tab named in the URL; anything else is the season. */
export function parseCircuitLeagueTab(raw: string | null | undefined): CircuitLeagueTab {
  return raw === "timeline" ? "timeline" : "season";
}
