import { queryOptions } from "@tanstack/react-query";
import { fetchJson } from "../../lib/api";
import type {
  CeremonySummary,
  CircuitCandidates,
  CircuitCeremonyBreakdown,
  CircuitDraftSnapshot,
  CircuitLeagueDetail,
  CircuitClaims,
  CircuitLeagueSummary,
  CircuitQueue,
  CircuitRoster,
  CircuitRosters,
  CircuitScoringContenders,
  CircuitStandings,
  CircuitSummary,
  CircuitTransaction,
  CircuitWaiverRun,
  CircuitWaivers,
  CircuitInboxInvite,
  InboxInvite,
  InboxItem,
  LeagueDetail,
  LeagueMember,
  LeagueSummary,
  SeasonMeta,
  SeasonSummary
} from "../../lib/types";
import { queryKeys } from "./keys";
import { ApiQueryError, unwrap } from "./errors";

/** Shared by every surface that needs the signed-in user's leagues. */
export function leaguesListQuery() {
  return queryOptions({
    queryKey: queryKeys.leagues.list(),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ leagues: LeagueSummary[] }>("/leagues", { method: "GET" }),
        "Failed to load leagues"
      );
      return data?.leagues ?? [];
    }
  });
}

/** Shared by the ceremonies index, season index and season detail. */
export function ceremoniesListQuery() {
  return queryOptions({
    queryKey: queryKeys.ceremonies.list(),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ ceremonies: CeremonySummary[] }>("/ceremonies", {
          method: "GET"
        }),
        "Failed to load ceremonies"
      );
      return data?.ceremonies ?? [];
    }
  });
}

export function leagueQuery(leagueId: number) {
  return queryOptions({
    queryKey: queryKeys.leagues.one(leagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ league: LeagueDetail }>(`/leagues/${leagueId}`, {
          method: "GET"
        }),
        "Unable to load league"
      );
      if (!data?.league) throw new ApiQueryError("Unable to load league");
      return data.league;
    }
  });
}

export type LeagueSeasonRow = SeasonSummary & SeasonMeta;

export function leagueSeasonsQuery(leagueId: number) {
  return queryOptions({
    queryKey: queryKeys.leagues.seasons(leagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ seasons: LeagueSeasonRow[] }>(`/leagues/${leagueId}/seasons`, {
          method: "GET"
        }),
        "Unable to load seasons"
      );
      return data?.seasons ?? [];
    }
  });
}

function isPositiveId(row: unknown): boolean {
  const id = (row as { id?: unknown } | null)?.id;
  return typeof id === "number" && Number.isFinite(id) && id > 0;
}

/**
 * Shared by the chrome bell and the invites inbox page: season invites and
 * full-season invites, newest first.
 */
export function invitesInboxQuery() {
  return queryOptions({
    queryKey: queryKeys.invites.inbox(),
    queryFn: async (): Promise<InboxItem[]> => {
      const [seasonRes, circuitRes] = await Promise.all([
        fetchJson<{ invites: InboxInvite[] }>("/seasons/invites/inbox", {
          method: "GET"
        }),
        fetchJson<{ invites: CircuitInboxInvite[] }>("/circuit-invites/inbox", {
          method: "GET"
        })
      ]);
      const seasonData = unwrap(seasonRes, "Could not load invites");
      const circuitData = unwrap(circuitRes, "Could not load invites");
      // Defensive: treat null/invalid rows as already-resolved invites and hide them.
      const seasons: InboxItem[] = (
        Array.isArray(seasonData?.invites) ? (seasonData.invites as unknown[]) : []
      )
        .filter((i): i is InboxInvite => isPositiveId(i))
        .map((invite) => ({ type: "season", key: `season-${invite.id}`, invite }));
      const fullSeasons: InboxItem[] = (
        Array.isArray(circuitData?.invites) ? (circuitData.invites as unknown[]) : []
      )
        .filter((i): i is CircuitInboxInvite => isPositiveId(i))
        .map((invite) => ({ type: "fullSeason", key: `full-${invite.id}`, invite }));
      return [...seasons, ...fullSeasons].sort((a, b) =>
        String(b.invite.created_at).localeCompare(String(a.invite.created_at))
      );
    }
  });
}

export function leagueMembersQuery(leagueId: number) {
  return queryOptions({
    queryKey: queryKeys.leagues.members(leagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ members: LeagueMember[] }>(`/leagues/${leagueId}/members`, {
          method: "GET"
        }),
        "Unable to load members"
      );
      return data?.members ?? [];
    }
  });
}

/** A league's Circuit competitions, listed beside its Seasons. */
export function leagueCircuitsQuery(leagueId: number) {
  return queryOptions({
    queryKey: queryKeys.leagues.circuits(leagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ circuit_leagues: CircuitLeagueSummary[] }>(
          `/leagues/${leagueId}/circuits`,
          { method: "GET" }
        ),
        "Unable to load seasons"
      );
      return data?.circuit_leagues ?? [];
    }
  });
}

/** Public Circuits a commissioner can start in a league. */
export function circuitsListQuery() {
  return queryOptions({
    queryKey: queryKeys.circuits.list(),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ circuits: CircuitSummary[] }>("/circuits", { method: "GET" }),
        "Unable to load seasons"
      );
      return data?.circuits ?? [];
    }
  });
}

export function circuitLeagueQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.detail(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitLeagueDetail>(`/circuit-leagues/${circuitLeagueId}`, {
          method: "GET"
        }),
        "Unable to load season"
      );
      if (!data) throw new ApiQueryError("Unable to load season");
      return data;
    }
  });
}

/** A member's roster in a league's season; `userId` null reads the viewer's own. */
export function circuitRosterQuery(circuitLeagueId: number, userId: number | null) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.roster(circuitLeagueId, userId),
    queryFn: async () => {
      const path =
        userId === null
          ? `/circuit-leagues/${circuitLeagueId}/roster`
          : `/circuit-leagues/${circuitLeagueId}/members/${userId}/roster`;
      const data = unwrap(
        await fetchJson<CircuitRoster>(path, { method: "GET" }),
        "Unable to load roster"
      );
      if (!data) throw new ApiQueryError("Unable to load roster");
      return data;
    }
  });
}

export function circuitTransactionsQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.transactions(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ transactions: CircuitTransaction[] }>(
          `/circuit-leagues/${circuitLeagueId}/transactions`,
          { method: "GET" }
        ),
        "Unable to load transactions"
      );
      return data?.transactions ?? [];
    }
  });
}

export function circuitStandingsQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.standings(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitStandings>(
          `/circuit-leagues/${circuitLeagueId}/standings`,
          { method: "GET" }
        ),
        "Unable to load standings"
      );
      if (!data) throw new ApiQueryError("Unable to load standings");
      return data;
    }
  });
}

export function circuitCeremonyBreakdownQuery(
  circuitLeagueId: number,
  ceremonyId: number
) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.ceremonyBreakdown(circuitLeagueId, ceremonyId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitCeremonyBreakdown>(
          `/circuit-leagues/${circuitLeagueId}/standings/ceremonies/${ceremonyId}`,
          { method: "GET" }
        ),
        "Unable to load the ceremony's points"
      );
      if (!data) throw new ApiQueryError("Unable to load the ceremony's points");
      return data;
    }
  });
}

/** Every contender that scored in the season (Final results); under the standings key. */
export function circuitScoringContendersQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.scoringContenders(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitScoringContenders>(
          `/circuit-leagues/${circuitLeagueId}/standings/contenders`,
          { method: "GET" }
        ),
        "Unable to load the results"
      );
      return data?.contenders ?? [];
    }
  });
}

export function circuitCandidatesQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.candidates(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitCandidates>(
          `/circuit-leagues/${circuitLeagueId}/candidates`,
          { method: "GET" }
        ),
        "Unable to load candidates"
      );
      if (!data) throw new ApiQueryError("Unable to load candidates");
      return data.candidates;
    }
  });
}

/** Every member's roster with its points (Final rosters); under the standings key. */
export function circuitFinalRostersQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.finalRosters(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitRosters>(`/circuit-leagues/${circuitLeagueId}/rosters`, {
          method: "GET"
        }),
        "Unable to load the results"
      );
      return data?.rosters ?? [];
    }
  });
}

/** A league's draft snapshot, or null before the commissioner starts it. */
export function circuitDraftQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.draft(circuitLeagueId),
    queryFn: async (): Promise<CircuitDraftSnapshot | null> => {
      const res = await fetchJson<CircuitDraftSnapshot>(
        `/circuit-leagues/${circuitLeagueId}/draft`,
        { method: "GET" }
      );
      if (!res.ok && res.errorCode === "CIRCUIT_DRAFT_NOT_STARTED") return null;
      const data = unwrap(res, "Unable to load the draft");
      if (!data) throw new ApiQueryError("Unable to load the draft");
      return data;
    }
  });
}

/** The viewer's draft queue in a league's season, top first. */
export function circuitQueueQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.queue(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitQueue>(`/circuit-leagues/${circuitLeagueId}/queue`, {
          method: "GET"
        }),
        "Unable to load your queue"
      );
      if (!data) throw new ApiQueryError("Unable to load your queue");
      return data;
    }
  });
}

/** A league's open waiver window, rolling priority and every chip. */
export function circuitWaiversQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.waivers(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitWaivers>(`/circuit-leagues/${circuitLeagueId}/waivers`, {
          method: "GET"
        }),
        "Unable to load waivers"
      );
      if (!data) throw new ApiQueryError("Unable to load waivers");
      return data;
    }
  });
}

/** A league's completed waiver runs, newest first. */
export function circuitWaiverResultsQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.waiverResults(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<{ runs: CircuitWaiverRun[] }>(
          `/circuit-leagues/${circuitLeagueId}/waivers/results`,
          { method: "GET" }
        ),
        "Unable to load waiver results"
      );
      return data?.runs ?? [];
    }
  });
}

/** The viewer's own claims in the open window, and their chips. */
export function circuitClaimsQuery(circuitLeagueId: number) {
  return queryOptions({
    queryKey: queryKeys.circuitLeagues.claims(circuitLeagueId),
    queryFn: async () => {
      const data = unwrap(
        await fetchJson<CircuitClaims>(`/circuit-leagues/${circuitLeagueId}/claims`, {
          method: "GET"
        }),
        "Unable to load your claims"
      );
      if (!data) throw new ApiQueryError("Unable to load your claims");
      return data;
    }
  });
}
