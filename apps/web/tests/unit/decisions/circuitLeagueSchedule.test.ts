import { describe, expect, it } from "vitest";
import {
  circuitLeagueTimelineInput,
  parseCircuitLeagueTab
} from "@/decisions/circuitLeagueSchedule";
import { circuitLeagueDetail } from "../circuitLeagues/fixtures";

describe("circuitLeagueTimelineInput", () => {
  it("turns the enabled events' ceremonies into nomination and ceremony occasions", () => {
    const { ceremonies, occasions } = circuitLeagueTimelineInput(
      circuitLeagueDetail().events
    );
    expect(
      ceremonies.map((c) => [c.ceremony_id, c.event_name, c.event_is_group])
    ).toEqual([
      [1, "Golden Reel", false],
      [2, "Guild Awards", true],
      [3, "Guild Awards", true]
    ]);
    expect(occasions.filter((o) => o.ceremony_id === 2)).toEqual([
      expect.objectContaining({ kind: "NOMINATION", date: "2027-01-07" }),
      expect.objectContaining({ kind: "WIN", date: "2027-01-30" })
    ]);
    expect(occasions.filter((o) => o.ceremony_id === 3).map((o) => o.date)).toEqual([
      null,
      null
    ]);
  });

  it("leaves out a disabled event", () => {
    const events = circuitLeagueDetail().events.map((e) =>
      e.id === 11 ? { ...e, enabled: false } : e
    );
    const { ceremonies, occasions } = circuitLeagueTimelineInput(events);
    expect(ceremonies.map((c) => c.ceremony_id)).toEqual([1]);
    expect(occasions.map((o) => o.ceremony_id)).toEqual([1, 1]);
  });
});

describe("parseCircuitLeagueTab", () => {
  it("reads the timeline and falls back to the season", () => {
    expect(parseCircuitLeagueTab("timeline")).toBe("timeline");
    expect(parseCircuitLeagueTab("season")).toBe("season");
    expect(parseCircuitLeagueTab("other")).toBe("season");
    expect(parseCircuitLeagueTab(null)).toBe("season");
  });
});
