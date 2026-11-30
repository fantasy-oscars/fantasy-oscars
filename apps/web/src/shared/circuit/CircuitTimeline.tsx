import { Fragment, useRef, type ReactNode } from "react";
import { Box, Stack, Text, Title } from "@ui";
import { EmptyState } from "@/primitives";
import { useCssVars } from "@/shared/dom/useCssVars";
import {
  GAP_BREAK_UNITS,
  circuitScheduleTimeline,
  type ScheduleDay,
  type TimelineCeremony,
  type TimelineOccasion,
  type TimelineWindow,
  scheduleDayLabel,
  scheduleOccasionLabel,
  scheduleWindowRange
} from "@/decisions/admin/circuitSchedule";

/**
 * One dated row. It is at least as tall as the stretch of the shared date
 * scale up to the next row, so both sides stay level with their dates; tall
 * content simply pushes the later rows down.
 */
function TimelineDay(props: { day: ScheduleDay; units: number }) {
  const { day, units } = props;
  const ref = useRef<HTMLLIElement>(null);
  useCssVars(ref, { "--schedule-timeline-units": units });
  return (
    <Box ref={ref} component="li" className="schedule-timelineDay">
      <Box className="schedule-timelineSide schedule-timelineScoring">
        {day.scoring.map((s) => (
          <Box key={`${s.ceremonyId}-${s.kind}`}>
            <Text fw="var(--fo-font-weight-bold)">
              {s.ceremonyLabel} · {scheduleOccasionLabel(s.kind)}
            </Text>
            {s.groupName ? (
              <Text className="muted" size="sm">
                {s.groupName}
              </Text>
            ) : null}
          </Box>
        ))}
      </Box>
      <Box className="schedule-timelineMarker">
        <Box component="span" className="schedule-timelineDot" />
        <Text component="time" dateTime={day.date} size="sm" className="muted">
          {scheduleDayLabel(day.date)}
        </Text>
      </Box>
      <Box className="schedule-timelineSide schedule-timelineWindows">
        {day.windows.map((w) => (
          <Box key={w.startsOn} className="schedule-timelineWindow">
            <Text fw="var(--fo-font-weight-bold)">
              <Text component="span" className="schedule-timelineTag" size="sm">
                Add/drop window
              </Text>{" "}
              {scheduleWindowRange(w)}
            </Text>
            <Text className="muted" size="sm">
              Resolves {scheduleDayLabel(w.resolvesOn)}, 00:00 PT
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Marks a stretch of the calendar left out of the scale. */
function TimelineBreak(props: { days: number }) {
  const ref = useRef<HTMLLIElement>(null);
  useCssVars(ref, { "--schedule-timeline-units": GAP_BREAK_UNITS });
  return (
    <Box ref={ref} component="li" className="schedule-timelineBreak">
      <Box className="schedule-timelineMarker">
        <Text component="span" size="sm" className="muted schedule-timelineBreakLabel">
          {props.days.toLocaleString("en-US")} days later
        </Text>
      </Box>
    </Box>
  );
}

/** The words around the timeline, which differ between the admin and the league. */
export type CircuitTimelineCopy = {
  intro: ReactNode;
  windowsHeading: string;
  noDates: string;
};

/**
 * A read-only timeline. Left: each ceremony's nominations and ceremony
 * dates. Right: the add/drop windows those days open. Rows sit on one date
 * scale, and a long quiet stretch is shown as a break rather than drawn to
 * scale. Ceremonies without dates are listed apart.
 */
export function CircuitTimeline(props: {
  ceremonies: ReadonlyArray<TimelineCeremony>;
  occasions: ReadonlyArray<TimelineOccasion>;
  windows: ReadonlyArray<TimelineWindow>;
  copy: CircuitTimelineCopy;
}) {
  const { copy } = props;
  const { days, undated } = circuitScheduleTimeline(
    props.ceremonies,
    props.occasions,
    props.windows
  );

  return (
    <Box>
      <Text className="muted">{copy.intro}</Text>

      {days.length === 0 ? (
        <Box mt="md">
          <EmptyState>
            {props.ceremonies.length === 0 ? "No ceremonies yet." : copy.noDates}
          </EmptyState>
        </Box>
      ) : (
        <>
          <Box className="schedule-timelineHead" aria-hidden="true" mt="md">
            <Text className="muted" size="sm" fw="var(--fo-font-weight-bold)">
              Scoring days
            </Text>
            <Text className="muted" size="sm" fw="var(--fo-font-weight-bold)">
              {copy.windowsHeading}
            </Text>
          </Box>
          <Box component="ol" className="schedule-timeline fo-listReset" mt="sm">
            {days.map((day, i) => {
              const next = days[i + 1];
              // A break row follows when the next day is past a long gap; the
              // scale then resumes after it.
              const units =
                next && next.gapBefore === null ? next.offset - day.offset : 0;
              return (
                <Fragment key={day.date}>
                  <TimelineDay day={day} units={units} />
                  {next && next.gapBefore !== null ? (
                    <TimelineBreak days={next.gapBefore} />
                  ) : null}
                </Fragment>
              );
            })}
          </Box>
        </>
      )}

      {undated.length > 0 ? (
        <Box mt="lg" component="section" aria-labelledby="timeline-needs-dates-title">
          <Title order={4} variant="section" id="timeline-needs-dates-title">
            Needs dates
          </Title>
          <Stack component="ul" gap="xs" mt="xs" className="fo-listReset">
            {undated.map((u) => (
              <Box key={u.ceremonyId} component="li">
                <Text>
                  {u.ceremonyLabel}
                  {u.groupName ? ` · ${u.groupName}` : ""}
                </Text>
                <Text className="muted" size="sm">
                  Missing:{" "}
                  {u.missing.map(scheduleOccasionLabel).join(" and ").toLowerCase()} date
                </Text>
              </Box>
            ))}
          </Stack>
        </Box>
      ) : null}
    </Box>
  );
}
