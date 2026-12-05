import { useId } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Button,
  Group,
  Popover,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  VisuallyHidden
} from "@ui";
import type {
  CircuitCandidateDirection,
  CircuitCandidateFilters,
  CircuitCandidateSort
} from "@/decisions/circuitCandidates";
import {
  filterAndSortCircuitCandidates,
  hasActiveCircuitCandidateFilters
} from "@/decisions/circuitCandidates";
import type { CircuitCandidate } from "@/lib/types";
import { circuitScoreKindLabel } from "@/decisions/circuitStandings";
import { PlayerName } from "@/shared/PlayerName";
import type { CircuitCandidatesView } from "@/orchestration/circuitStandings";
import { circuitLeaguePath } from "@/lib/routes";
import {
  CircuitPageError,
  CircuitPageFrame,
  CircuitPageSkeleton
} from "@/features/circuitLeagues/ui/CircuitPageFrame";
import "@/primitives/baseline.css";

const sortLabels: Array<{ key: CircuitCandidateSort; label: string }> = [
  { key: "category", label: "Category" },
  { key: "film", label: "Film" },
  { key: "performer", label: "Performer" },
  { key: "points", label: "Points" },
  { key: "team", label: "Team" }
];

function pointsLabel(points: number) {
  return `${Number(points.toFixed(2))} ${points === 1 ? "pt" : "pts"}`;
}

function ScoreDetails(props: { candidate: CircuitCandidate }) {
  const { candidate } = props;
  const labelId = useId();
  return (
    <Popover position="bottom-start" withArrow shadow="var(--brand-shadow-overlay)">
      <Popover.Target>
        <Button
          variant="subtle"
          size="compact-sm"
          className="fo-candidates-points"
          aria-haspopup="dialog"
          aria-label={`Show scoring details for ${candidate.film.title}: ${pointsLabel(candidate.points)}`}
        >
          {pointsLabel(candidate.points)}
        </Button>
      </Popover.Target>
      <Popover.Dropdown
        className="fo-candidates-dropdown"
        aria-labelledby={labelId}
        role="dialog"
      >
        <Stack gap="sm" maw="min(32rem, calc(100vw - 2rem))">
          <VisuallyHidden id={labelId}>
            Scoring details for {candidate.film.title}
          </VisuallyHidden>
          <Text fw="var(--fo-font-weight-bold)">
            Candidate points: {pointsLabel(candidate.points)}
          </Text>
          {candidate.score_breakdown.length === 0 ? (
            <Text variant="muted">No scoring occasions yet.</Text>
          ) : (
            <Table
              aria-label={`Scoring details for ${candidate.film.title}`}
              className="fo-candidates-detailTable"
              withRowBorders
            >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Occasion</Table.Th>
                  <Table.Th>Candidate points</Table.Th>
                  <Table.Th>Credited to</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {candidate.score_breakdown.map((line) => (
                  <Table.Tr key={`${line.ceremony_id}:${line.kind}`}>
                    <Table.Td>
                      {line.ceremony_name ?? "Ceremony"} ·{" "}
                      {circuitScoreKindLabel(line.kind)}
                    </Table.Td>
                    <Table.Td className="fo-candidates-points">
                      {pointsLabel(line.candidate_points)}
                    </Table.Td>
                    <Table.Td>
                      {line.members.length === 0 ? (
                        <Text variant="muted">
                          Nobody held this candidate at scoring time.
                        </Text>
                      ) : (
                        <Stack gap="xs">
                          {line.members.map((member) => (
                            <Group
                              key={member.user_id}
                              gap="xs"
                              wrap="nowrap"
                              align="center"
                            >
                              <PlayerName
                                name={member.username}
                                avatarKey={member.avatar_key}
                                density="dense"
                              />
                              <Text className="fo-candidates-points">
                                {pointsLabel(member.points)}
                              </Text>
                            </Group>
                          ))}
                        </Stack>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function SortHeader(props: {
  label: string;
  field: CircuitCandidateSort;
  sort: CircuitCandidateSort;
  direction: CircuitCandidateDirection;
  onSort: (field: CircuitCandidateSort) => void;
}) {
  const active = props.sort === props.field;
  return (
    <Table.Th
      aria-sort={
        active ? (props.direction === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <Button
        variant="subtle"
        size="compact-sm"
        className="fo-candidates-sort"
        data-active={active ? "true" : undefined}
        aria-label={`Sort by ${props.label}${
          active
            ? `, currently ${props.direction === "asc" ? "ascending" : "descending"}`
            : ""
        }`}
        onClick={() => props.onSort(props.field)}
      >
        {props.label}
        <Text component="span" aria-hidden="true" className="fo-candidates-sortMark">
          {active ? (props.direction === "asc" ? "↑" : "↓") : "↕"}
        </Text>
      </Button>
    </Table.Th>
  );
}

export function CircuitCandidatesScreen(props: {
  view: CircuitCandidatesView;
  filters: CircuitCandidateFilters;
  onFiltersChange: (filters: CircuitCandidateFilters, replace?: boolean) => void;
}) {
  const { view } = props;
  if (view.state === "loading") {
    return <CircuitPageSkeleton label="Loading candidates" rows={6} />;
  }
  if (view.state === "error") {
    return (
      <CircuitPageError
        title="Candidates"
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
  const rows = filterAndSortCircuitCandidates(view.candidates, props.filters);
  const clearFilters = () =>
    props.onFiltersChange({
      ...props.filters,
      category: "",
      search: "",
      team: "all",
      ownership: "all",
      points: "all"
    });
  const sortBy = (field: CircuitCandidateSort) => {
    const direction =
      props.filters.sort === field
        ? props.filters.direction === "asc"
          ? "desc"
          : "asc"
        : field === "points"
          ? "desc"
          : "asc";
    props.onFiltersChange({ ...props.filters, sort: field, direction });
  };

  return (
    <CircuitPageFrame
      title="Candidates"
      subtitle={`${detail.circuit?.name ?? "Season"} · ${detail.league.name}`}
      actions={
        <Button component={Link} to={circuitLeaguePath(link)} variant="outline">
          Back to season
        </Button>
      }
    >
      <Stack
        component="section"
        gap="md"
        aria-labelledby="circuit-candidates-filter-title"
      >
        <Group justify="space-between" align="center" wrap="wrap">
          <Text id="circuit-candidates-filter-title" fw="var(--fo-font-weight-bold)">
            Filter candidates
          </Text>
          {hasActiveCircuitCandidateFilters(props.filters) && rows.length > 0 ? (
            <Button variant="subtle" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </Group>
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }} spacing="sm">
          <Select
            label="Category"
            placeholder="All categories"
            value={props.filters.category || null}
            clearable
            data={detail.categories.map((category) => ({
              value: String(category.id),
              label: category.name
            }))}
            onChange={(value) =>
              props.onFiltersChange({ ...props.filters, category: value ?? "" })
            }
          />
          <TextInput
            label="Film or performer"
            value={props.filters.search}
            onChange={(event) =>
              props.onFiltersChange(
                { ...props.filters, search: event.currentTarget.value },
                true
              )
            }
          />
          <Select
            label="Team"
            value={props.filters.team}
            data={[
              { value: "all", label: "All teams" },
              { value: "none", label: "Not held" },
              ...detail.members.map((member) => ({
                value: String(member.user_id),
                label: member.username
              }))
            ]}
            onChange={(value) =>
              props.onFiltersChange({ ...props.filters, team: value ?? "all" })
            }
          />
          <Select
            label="Ownership"
            value={props.filters.ownership}
            data={[
              { value: "all", label: "All ownership" },
              { value: "current", label: "Currently held" },
              { value: "former", label: "Formerly held" },
              { value: "never", label: "Never held" }
            ]}
            onChange={(value) =>
              props.onFiltersChange({
                ...props.filters,
                ownership:
                  value === "current" || value === "former" || value === "never"
                    ? value
                    : "all"
              })
            }
          />
          <Select
            label="Points"
            value={props.filters.points}
            data={[
              { value: "all", label: "All points" },
              { value: "positive", label: "Positive points" },
              { value: "zero", label: "Zero points" }
            ]}
            onChange={(value) =>
              props.onFiltersChange({
                ...props.filters,
                points: value === "positive" || value === "zero" ? value : "all"
              })
            }
          />
        </SimpleGrid>
      </Stack>

      <Box
        component="div"
        role="region"
        tabIndex={0}
        aria-label="Candidates table. Scroll horizontally to view all columns."
        className="fo-candidates-scroll"
      >
        {rows.length === 0 ? (
          <Stack gap="xs" py="md" align="flex-start">
            <Text>
              {view.candidates.length === 0
                ? "No candidates are available for this season yet."
                : "No candidates match these filters."}
            </Text>
            {view.candidates.length > 0 &&
            hasActiveCircuitCandidateFilters(props.filters) ? (
              <Button variant="subtle" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </Stack>
        ) : (
          <Table className="fo-candidates-table" aria-label="Candidates">
            <Table.Thead>
              <Table.Tr>
                {sortLabels.map(({ key, label }) => (
                  <SortHeader
                    key={key}
                    field={key}
                    label={label}
                    sort={props.filters.sort}
                    direction={props.filters.direction}
                    onSort={sortBy}
                  />
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((candidate) => (
                <Table.Tr key={candidate.key}>
                  <Table.Td>{candidate.category.name}</Table.Td>
                  <Table.Td>
                    <Text fw="var(--fo-font-weight-bold)">
                      {candidate.film.title}
                      {candidate.film.release_year
                        ? ` (${candidate.film.release_year})`
                        : ""}
                    </Text>
                  </Table.Td>
                  <Table.Td>{candidate.performer?.name ?? "—"}</Table.Td>
                  <Table.Td>
                    <ScoreDetails candidate={candidate} />
                  </Table.Td>
                  <Table.Td>
                    {candidate.owner ? (
                      <PlayerName
                        name={candidate.owner.username}
                        avatarKey={candidate.owner.avatar_key}
                        density="dense"
                      />
                    ) : (
                      <Text variant="muted">Not held</Text>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Box>
    </CircuitPageFrame>
  );
}
