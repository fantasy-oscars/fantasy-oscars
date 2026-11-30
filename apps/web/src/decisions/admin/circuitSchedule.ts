/*
 * The Circuit editor's Schedule timeline. Pure: no IO.
 *
 * One row per day that has a scoring occasion or opens an add/drop window.
 * Scoring occasions go on the left, labelled by ceremony and, where grouped,
 * group; windows go on the right. Windows come from the API, derived from
 * every occasion as if each ceremony were enabled (ADR 0007, section 3).
 *
 * Both sides share one date scale: each day carries an `offset` in day units
 * from the first day, so an occasion and the window it opens sit level. A
 * gap longer than GAP_THRESHOLD_DAYS between two days is not drawn to scale;
 * it collapses to GAP_BREAK_UNITS and the later day reports `gapBefore`, the
 * real number of days skipped, so the screen can mark the break.
 */

/** Days between two dated rows beyond which continuity is shown as broken. */
export const GAP_THRESHOLD_DAYS = 14;

/** Scale units a broken gap occupies, whatever its real length. */
export const GAP_BREAK_UNITS = 3;

export type ScheduleScoringEntry = {
  ceremonyId: number;
  ceremonyLabel: string;
  groupName: string | null;
  kind: "NOMINATION" | "WIN";
};

export type ScheduleWindowEntry = {
  startsOn: string;
  endsOn: string;
  resolvesOn: string;
  /** Days covered, counting both ends; sizes the window on the shared scale. */
  lengthDays: number;
};

export type ScheduleDay = {
  date: string;
  scoring: ScheduleScoringEntry[];
  windows: ScheduleWindowEntry[];
  /** Position on the shared scale: day units from the first day, gaps collapsed. */
  offset: number;
  /** Real days since the previous day when that gap broke continuity, else null. */
  gapBefore: number | null;
};

export type ScheduleUndated = {
  ceremonyId: number;
  ceremonyLabel: string;
  groupName: string | null;
  missing: Array<"NOMINATION" | "WIN">;
};

export type TimelineCeremony = {
  ceremony_id: number;
  ceremony_name: string | null;
  ceremony_code: string | null;
  event_name: string;
  event_is_group: boolean;
};

export type TimelineOccasion = {
  ceremony_id: number;
  ceremony_name: string | null;
  ceremony_code: string | null;
  kind: "NOMINATION" | "WIN";
  date: string | null;
};

export type TimelineWindow = { starts_on: string; ends_on: string; resolves_on: string };

function labelOf(c: {
  ceremony_name: string | null;
  ceremony_code: string | null;
  ceremony_id: number;
}) {
  return c.ceremony_name || c.ceremony_code || `Ceremony ${c.ceremony_id}`;
}

export function circuitScheduleTimeline(
  ceremonies: ReadonlyArray<TimelineCeremony>,
  occasions: ReadonlyArray<TimelineOccasion>,
  windows: ReadonlyArray<TimelineWindow>
): { days: ScheduleDay[]; undated: ScheduleUndated[]; span: number } {
  const groupNameOf = new Map(
    ceremonies.map((c) => [c.ceremony_id, c.event_is_group ? c.event_name : null])
  );
  const days = new Map<string, ScheduleDay>();
  const dayOf = (date: string) => {
    let day = days.get(date);
    if (!day) {
      day = { date, scoring: [], windows: [], offset: 0, gapBefore: null };
      days.set(date, day);
    }
    return day;
  };
  const undated = new Map<number, ScheduleUndated>();

  for (const o of occasions) {
    const groupName = groupNameOf.get(o.ceremony_id) ?? null;
    if (o.date === null) {
      const entry = undated.get(o.ceremony_id) ?? {
        ceremonyId: o.ceremony_id,
        ceremonyLabel: labelOf(o),
        groupName,
        missing: []
      };
      entry.missing.push(o.kind);
      undated.set(o.ceremony_id, entry);
      continue;
    }
    dayOf(o.date).scoring.push({
      ceremonyId: o.ceremony_id,
      ceremonyLabel: labelOf(o),
      groupName,
      kind: o.kind
    });
  }
  for (const w of windows) {
    dayOf(w.starts_on).windows.push({
      startsOn: w.starts_on,
      endsOn: w.ends_on,
      resolvesOn: w.resolves_on,
      lengthDays: Math.max(1, daysBetween(w.starts_on, w.ends_on) + 1)
    });
  }

  const sorted = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  let offset = 0;
  sorted.forEach((day, i) => {
    const prev = sorted[i - 1];
    if (prev) {
      const gap = daysBetween(prev.date, day.date);
      if (gap > GAP_THRESHOLD_DAYS) {
        day.gapBefore = gap;
        offset += GAP_BREAK_UNITS;
      } else {
        offset += gap;
      }
    }
    day.offset = offset;
  });

  return { days: sorted, undated: [...undated.values()], span: offset };
}

const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric"
});

const shortDayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric"
});

function utcDate(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

function daysBetween(from: string, to: string) {
  return Math.round((utcDate(to).getTime() - utcDate(from).getTime()) / 86_400_000);
}

/** A whole day, `YYYY-MM-DD`, as "Wed, Jan 6, 2027"; no time zone shifts it. */
export function scheduleDayLabel(day: string): string {
  return dayFormat.format(utcDate(day));
}

/** "Jan 6 – Jan 9" for a window's covered days. */
export function scheduleWindowRange(w: ScheduleWindowEntry): string {
  return `${shortDayFormat.format(utcDate(w.startsOn))} – ${shortDayFormat.format(
    utcDate(w.endsOn)
  )}`;
}

export function scheduleOccasionLabel(kind: "NOMINATION" | "WIN"): string {
  return kind === "NOMINATION" ? "Nominations" : "Ceremony";
}
