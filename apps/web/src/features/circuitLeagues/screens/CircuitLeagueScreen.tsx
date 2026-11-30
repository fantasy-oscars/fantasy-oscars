import { Link } from "react-router-dom";
import { Box, Button, Group, SegmentedControl, Skeleton, Stack, Text, Title } from "@ui";
import type { AreaSaveResult, CircuitLeagueView } from "@/orchestration/circuitLeague";
import type { CircuitInvitesState } from "@/orchestration/circuitInvites";
import type { FullSeasonSettings, SettingsArea } from "@/decisions/fullSeasonSettings";
import { circuitLeagueStatusLabel } from "@/decisions/circuitLeague";
import { comingSoonNote } from "@/decisions/goLive";
import {
  CIRCUIT_LEAGUE_TABS,
  circuitLeagueTimelineInput,
  type CircuitLeagueTab
} from "@/decisions/circuitLeagueSchedule";
import {
  circuitSeasonTiles,
  type CircuitSeasonTileKey
} from "@/decisions/circuitSeasonTiles";
import type { CircuitAddDropTarget } from "@/decisions/circuitAddDrop";
import { statusTone } from "@/decisions/statusTone";
import type { ApiResult } from "@/lib/types";
import {
  circuitDraftPath,
  circuitRosterPath,
  circuitRulesPath,
  circuitStandingsPath,
  circuitTransactionsPath,
  circuitWaiversPath,
  leaguePath
} from "@/lib/routes";
import { PageError } from "@/shared/page-state";
import { StatusPill } from "@/shared/pills";
import { StandardCard } from "@/primitives";
import {
  CircuitTimeline,
  type CircuitTimelineCopy
} from "@/shared/circuit/CircuitTimeline";
import { CircuitInvitesModal } from "@/features/circuitLeagues/ui/CircuitInvitesModal";
import { CircuitLeagueMembersSection } from "@/features/circuitLeagues/ui/CircuitLeagueMembersSection";
import { CircuitLeagueMembershipBar } from "@/features/circuitLeagues/ui/CircuitLeagueMembershipBar";
import {
  SeasonTiles,
  SeasonTilesSkeleton
} from "@/features/circuitLeagues/ui/SeasonTiles";
import { FullSeasonSettingsSection } from "./FullSeasonSettingsSection";
import "@/primitives/baseline.css";

const ADD_DROP_NOTE_ID = "full-season-add-drop-note";

const TIMELINE_COPY: CircuitTimelineCopy = {
  intro:
    "Scoring days on the left. On the right, the add/drop windows they open. Windows resolve at midnight Pacific time after their last day.",
  windowsHeading: "Add/drop windows",
  noDates: "No dates yet. They appear once the ceremonies have them."
};

function CircuitLeagueSkeleton() {
  return (
    <Box className="baseline-page" role="status" aria-label="Loading season">
      <Box className="baseline-pageInner">
        <Stack component="section" gap="md">
          <Skeleton height="var(--fo-font-size-hero-title)" width="44%" />
          <SeasonTilesSkeleton />
          <Box className="baseline-grid2Wide">
            <StandardCard>
              <Stack gap="sm">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} height="56px" width="100%" />
                ))}
              </Stack>
            </StandardCard>
            <Stack gap="sm">
              <Skeleton height="var(--fo-font-size-sm)" width="30%" />
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} height="var(--fo-font-size-sm)" width="72%" />
              ))}
            </Stack>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}

export function CircuitLeagueScreen(props: {
  view: CircuitLeagueView;
  /** Where Add/drop leads; null hides it (not in season, not a member, or loading). */
  addDrop?: CircuitAddDropTarget | null;
  /** The viewer's unused priority passes by pick, for the Waivers tile. */
  passPicks?: number[];
  /** The tab shown; the season by default. */
  tab?: CircuitLeagueTab;
  onTabChange?: (tab: CircuitLeagueTab) => void;
  acting: boolean;
  memberStatus: ApiResult | null;
  lockStatus: ApiResult | null;
  onSaveArea: (area: SettingsArea, next: FullSeasonSettings) => Promise<AreaSaveResult>;
  /** The commissioner's invites; the modal shows while `open`. */
  invites?: {
    state: CircuitInvitesState;
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
  };
  onJoin: () => void;
  onLeave: () => void;
  onInitialize: () => void;
}) {
  const { view, invites } = props;
  const tab = props.tab ?? "season";

  if (view.state === "loading") return <CircuitLeagueSkeleton />;
  if (view.state === "error") {
    return (
      <Box className="baseline-page">
        <Box className="baseline-pageInner">
          <Stack component="section" gap="md">
            <Box component="header">
              <Title order={2} className="baseline-textHeroTitle">
                Season
              </Title>
              <Text className="baseline-textBody">
                {view.notFound ? "Season not found." : "Unable to load"}
              </Text>
            </Box>
            <PageError message={view.message} requestId={view.requestId} />
          </Stack>
        </Box>
      </Box>
    );
  }

  const { detail, settings, editable } = view;
  const { league, viewer } = detail;
  const statusLabel = circuitLeagueStatusLabel(detail.circuit_league.status);
  const comingSoon = comingSoonNote({ status: detail.circuit?.status });
  const link = {
    leagueId: league.id,
    leagueName: league.name,
    circuitLeagueId: detail.circuit_league.id
  };
  const addDrop = props.addDrop ?? null;
  const addDropPath = addDrop
    ? `${addDrop.page === "roster" ? circuitRosterPath(link) : circuitWaiversPath(link)}${
        addDrop.hash ? `#${addDrop.hash}` : ""
      }`
    : null;
  const tilePaths: Record<CircuitSeasonTileKey, string> = {
    draft: circuitDraftPath(link),
    roster: circuitRosterPath(link),
    transactions: circuitTransactionsPath(link),
    waivers: circuitWaiversPath(link),
    standings: circuitStandingsPath(link),
    rules: circuitRulesPath(link)
  };
  const timeline = circuitLeagueTimelineInput(detail.events);
  const tiles = circuitSeasonTiles({
    status: detail.circuit_league.status,
    isMember: viewer.is_member,
    passPicks: props.passPicks ?? []
  }).map((tile) => ({ ...tile, to: tilePaths[tile.key] }));

  return (
    <Box className="baseline-page">
      <Box className="baseline-pageInner">
        <Stack component="section" gap="md">
          <Group
            component="header"
            justify="space-between"
            align="flex-start"
            wrap="wrap"
          >
            <Stack gap="var(--fo-space-dense-2)" miw="var(--fo-space-0)">
              <Title order={2} className="baseline-textHeroTitle baseline-wrapAnywhere">
                {detail.circuit?.name ?? "Season"}
              </Title>
              <Group gap="sm" wrap="wrap">
                <Text className="baseline-textBody baseline-wrapAnywhere">
                  {league.name}
                </Text>
                <StatusPill {...statusTone(statusLabel)}>{statusLabel}</StatusPill>
              </Group>
              {comingSoon ? <Text variant="helper">{comingSoon}</Text> : null}
            </Stack>
            <Stack gap="xs" className="full-season-actions">
              <Group gap="sm" wrap="wrap">
                {addDrop && addDropPath ? (
                  <Button
                    component={Link}
                    to={addDropPath}
                    variant="filled"
                    className="full-season-addDrop"
                    aria-describedby={addDrop.note ? ADD_DROP_NOTE_ID : undefined}
                  >
                    Add/drop
                  </Button>
                ) : null}
                <Button
                  component={Link}
                  to={leaguePath({ leagueId: league.id, leagueName: league.name })}
                  variant="outline"
                  className="full-season-back"
                >
                  Back to league
                </Button>
              </Group>
              {addDrop?.note ? (
                <Text
                  id={ADD_DROP_NOTE_ID}
                  role="status"
                  variant="muted"
                  className="baseline-textBody"
                >
                  {addDrop.note}
                </Text>
              ) : null}
            </Stack>
          </Group>

          <CircuitLeagueMembershipBar
            open={editable.all}
            canJoin={viewer.is_league_member}
            isMember={viewer.is_member}
            acting={props.acting}
            status={props.memberStatus}
            onJoin={props.onJoin}
            onLeave={props.onLeave}
          />

          <SegmentedControl
            aria-label="Show season"
            className="circuit-boardToggle"
            value={tab}
            onChange={(v: string) =>
              props.onTabChange?.(v === "timeline" ? "timeline" : "season")
            }
            data={CIRCUIT_LEAGUE_TABS}
          />

          {tab === "timeline" ? (
            <StandardCard>
              <CircuitTimeline
                ceremonies={timeline.ceremonies}
                occasions={timeline.occasions}
                windows={detail.waiver_windows}
                copy={TIMELINE_COPY}
              />
            </StandardCard>
          ) : (
            <>
              <SeasonTiles tiles={tiles} />

              <Box className="baseline-grid2Wide">
                <FullSeasonSettingsSection
                  detail={detail}
                  settings={settings}
                  onSave={props.onSaveArea}
                />
                <CircuitLeagueMembersSection
                  members={detail.members}
                  open={editable.all}
                  canManage={viewer.can_manage}
                  acting={props.acting}
                  lockStatus={props.lockStatus}
                  onInvite={props.invites?.onOpen}
                  onInitialize={props.onInitialize}
                />
              </Box>
            </>
          )}
          {invites && viewer.can_manage && editable.all ? (
            <CircuitInvitesModal
              opened={invites.open}
              onClose={invites.onClose}
              invites={invites.state.invites}
              loading={invites.state.loading}
              loadError={invites.state.loadError}
              working={invites.state.working}
              status={invites.state.status}
              username={invites.state.username}
              searching={invites.state.searching}
              matches={invites.state.matches}
              onChangeUsername={invites.state.changeUsername}
              onPickUser={invites.state.pickUser}
              onInviteUser={invites.state.inviteUser}
              label={invites.state.label}
              onChangeLabel={invites.state.setLabel}
              onCreateLink={invites.state.createLink}
              newLink={invites.state.newLink}
              onCopyNewLink={invites.state.copyNewLink}
              onRevoke={invites.state.revoke}
            />
          ) : null}
        </Stack>
      </Box>
    </Box>
  );
}
