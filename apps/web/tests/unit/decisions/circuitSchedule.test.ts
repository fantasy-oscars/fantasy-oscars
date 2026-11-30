import { describe, expect, it } from "vitest";
import {
  GAP_BREAK_UNITS,
  GAP_THRESHOLD_DAYS,
  circuitScheduleTimeline
} from "@/decisions/admin/circuitSchedule";

const ceremonies = [
  {
    ceremony_id: 1,
    ceremony_name: "Oscars",
    ceremony_code: "oscars",
    event_name: "Oscars",
    event_is_group: false
  },
  {
    ceremony_id: 2,
    ceremony_name: "Globes",
    ceremony_code: "globes",
    event_name: "Awards season",
    event_is_group: true
  }
];

const occ = (ceremony_id: number, kind: "NOMINATION" | "WIN", date: string | null) => ({
  ceremony_id,
  ceremony_name: null,
  ceremony_code: ceremony_id === 1 ? "oscars" : "globes",
  kind,
  date
});

const win = (starts_on: string, ends_on: string, resolves_on: string) => ({
  starts_on,
  ends_on,
  resolves_on
});

describe("circuitScheduleTimeline", () => {
  it("is empty with no dates", () => {
    expect(circuitScheduleTimeline(ceremonies, [], [])).toEqual({
      days: [],
      undated: [],
      span: 0
    });
  });

  it("sorts days and scales offsets to real days within the threshold", () => {
    const { days, span } = circuitScheduleTimeline(
      ceremonies,
      [occ(1, "WIN", "2027-01-10"), occ(1, "NOMINATION", "2027-01-02")],
      [win("2027-01-04", "2027-01-05", "2027-01-06")]
    );
    expect(days.map((d) => [d.date, d.offset, d.gapBefore])).toEqual([
      ["2027-01-02", 0, null],
      ["2027-01-04", 2, null],
      ["2027-01-10", 8, null]
    ]);
    expect(span).toBe(8);
  });

  it("puts an occasion and a window starting the same day on one row", () => {
    const { days } = circuitScheduleTimeline(
      ceremonies,
      [occ(2, "WIN", "2027-01-05")],
      [win("2027-01-05", "2027-01-07", "2027-01-08")]
    );
    expect(days).toHaveLength(1);
    expect(days[0]!.scoring[0]).toMatchObject({ groupName: "Awards season" });
    expect(days[0]!.windows[0]).toMatchObject({ lengthDays: 3 });
  });

  it("keeps a gap at the threshold to scale", () => {
    const { days } = circuitScheduleTimeline(
      ceremonies,
      [occ(1, "NOMINATION", "2027-01-01"), occ(1, "WIN", "2027-01-15")],
      []
    );
    expect(GAP_THRESHOLD_DAYS).toBe(14);
    expect(days[1]).toMatchObject({ offset: 14, gapBefore: null });
  });

  it("collapses a gap beyond the threshold and reports its real length", () => {
    const { days, span } = circuitScheduleTimeline(
      ceremonies,
      [
        occ(1, "NOMINATION", "2027-01-01"),
        occ(1, "WIN", "2027-03-01"),
        occ(2, "WIN", "2027-03-03")
      ],
      []
    );
    expect(days[1]).toMatchObject({ offset: GAP_BREAK_UNITS, gapBefore: 59 });
    expect(days[2]).toMatchObject({ offset: GAP_BREAK_UNITS + 2, gapBefore: null });
    expect(span).toBe(GAP_BREAK_UNITS + 2);
  });

  it("counts days across month, year and daylight-saving boundaries", () => {
    const { days } = circuitScheduleTimeline(
      ceremonies,
      [
        occ(1, "NOMINATION", "2026-12-30"),
        occ(1, "WIN", "2027-01-02"),
        occ(2, "WIN", "2027-03-14")
      ],
      []
    );
    expect(days[1]!.offset).toBe(3);
    expect(days[2]).toMatchObject({ gapBefore: 71 });
  });

  it("lists ceremonies with missing dates apart from the scale", () => {
    const { days, undated } = circuitScheduleTimeline(
      ceremonies,
      [occ(2, "NOMINATION", null), occ(2, "WIN", null), occ(1, "WIN", "2027-01-02")],
      []
    );
    expect(days).toHaveLength(1);
    expect(undated).toEqual([
      {
        ceremonyId: 2,
        ceremonyLabel: "globes",
        groupName: "Awards season",
        missing: ["NOMINATION", "WIN"]
      }
    ]);
  });
});
