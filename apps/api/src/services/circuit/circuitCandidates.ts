import type { DbClient } from "../../data/db.js";
import {
  listCircuitLeagueCategories,
  listCircuitLeagueEvents,
  listCircuitLeagueMembers
} from "../../data/repositories/circuitLeagueRepository.js";
import {
  listCircuitOwnershipHistory,
  listOpenOwnershipsForLeague
} from "../../data/repositories/circuitOwnershipRepository.js";
import {
  listCircuitCategories,
  listCircuitCeremonies
} from "../../data/repositories/circuitRepository.js";
import { listOfficialCircuitCandidateNominations } from "../../data/repositories/circuitCandidateRepository.js";
import { listScoreEntries } from "../../data/repositories/circuitScoreRepository.js";
import { listCircuitSelectionsByIds } from "../../data/repositories/circuitSelectionRepository.js";
import {
  circuitCandidateKey,
  circuitCandidatePoints,
  type CircuitCandidateIdentity
} from "../../domain/circuitCandidatePoints.js";
import { resultsDateOf } from "../../domain/circuit.js";
import { ceremonyOrderOf, type CeremonyOrder } from "../../domain/circuitPoints.js";
import { roundPoints } from "../../domain/circuitScoring.js";
import { internalError } from "../../errors.js";
import { requireVisibleCircuitLeague, type Viewer } from "./circuitLeagues.js";

type PublicMember = {
  user_id: number;
  username: string;
  avatar_key: string;
};

type CandidateLineBuilder = {
  ceremony_id: number;
  ceremony_name: string | null;
  kind: "NOMINATION" | "WIN";
  candidate_points_cents: number;
  credited_points_cents: number;
  members: Map<number, { member: PublicMember; points_cents: number }>;
};

type CandidateBuilder = {
  key: string;
  circuit_category_id: number;
  category_name: string;
  category_kind: string;
  film_tmdb_id: number;
  film_title: string;
  film_release_year: number | null;
  film_poster_url: string | null;
  person_tmdb_id: number | null;
  person_name: string | null;
  was_held: boolean;
  current_owner: PublicMember | null;
  points_cents: number;
  lines: Map<string, CandidateLineBuilder>;
};

const cents = (points: number) => Math.round(points * 100);

function lineFor(
  candidate: CandidateBuilder,
  input: { ceremony_id: number; ceremony_name: string | null; kind: "NOMINATION" | "WIN" }
) {
  const key = `${input.ceremony_id}:${input.kind}`;
  let line = candidate.lines.get(key);
  if (!line) {
    line = {
      ...input,
      candidate_points_cents: 0,
      credited_points_cents: 0,
      members: new Map()
    };
    candidate.lines.set(key, line);
  }
  return line;
}

function compareLines(order: CeremonyOrder) {
  const rank = (id: number) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  return (a: CandidateLineBuilder, b: CandidateLineBuilder) =>
    rank(a.ceremony_id) - rank(b.ceremony_id) ||
    (a.kind === b.kind ? 0 : a.kind === "NOMINATION" ? -1 : 1);
}

/** Candidate catalog for one league, including official candidates never held there. */
export async function getCircuitCandidates(
  client: DbClient,
  circuitLeagueId: number,
  viewer: Viewer,
  now: Date = new Date()
) {
  const { circuitLeague } = await requireVisibleCircuitLeague(
    client,
    circuitLeagueId,
    viewer
  );
  const [
    categories,
    categorySettings,
    eventSettings,
    ceremonies,
    ownershipHistory,
    openOwnerships,
    entries,
    members
  ] = await Promise.all([
    listCircuitCategories(client, circuitLeague.circuit_id),
    listCircuitLeagueCategories(client, circuitLeague.id),
    listCircuitLeagueEvents(client, circuitLeague.id),
    listCircuitCeremonies(client, circuitLeague.circuit_id, { publicOnly: true }),
    listCircuitOwnershipHistory(client, circuitLeague.id),
    listOpenOwnershipsForLeague(client, circuitLeague.id),
    listScoreEntries(client, circuitLeague.id),
    listCircuitLeagueMembers(client, circuitLeague.id)
  ]);
  const enabledEvents = new Map(
    eventSettings.map((event) => [event.circuit_event_id, event.weight])
  );
  const enabledCeremonies = ceremonies.filter((ceremony) =>
    enabledEvents.has(ceremony.circuit_event_id)
  );
  const officialNominations = await listOfficialCircuitCandidateNominations(
    client,
    circuitLeague.circuit_id,
    enabledCeremonies.map((ceremony) => ceremony.ceremony_id)
  );
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const ceremonyById = new Map(
    enabledCeremonies.map((ceremony) => [ceremony.ceremony_id, ceremony])
  );
  const categoryWeights = new Map(
    categorySettings.map((category) => [category.circuit_category_id, category.weight])
  );
  const memberById = new Map(
    members.map((member) => [
      member.id,
      {
        user_id: member.user_id,
        username: member.username,
        avatar_key: member.avatar_key
      } satisfies PublicMember
    ])
  );
  const selectionIds = [
    ...new Set([
      ...ownershipHistory.map((ownership) => ownership.selection_id),
      ...entries.map((entry) => entry.selection_id)
    ])
  ];
  const selections = await listCircuitSelectionsByIds(client, selectionIds);
  const candidates = new Map<string, CandidateBuilder>();

  const ensureCandidate = (
    identity: CircuitCandidateIdentity,
    metadata: {
      category_name: string;
      category_kind: string;
      film_title: string;
      film_release_year: number | null;
      film_poster_url: string | null;
      person_name: string | null;
    }
  ) => {
    const key = circuitCandidateKey(identity);
    let candidate = candidates.get(key);
    if (!candidate) {
      candidate = {
        key,
        circuit_category_id: identity.circuit_category_id,
        category_name: metadata.category_name,
        category_kind: metadata.category_kind,
        film_tmdb_id: identity.film_tmdb_id,
        film_title: metadata.film_title,
        film_release_year: metadata.film_release_year,
        film_poster_url: metadata.film_poster_url,
        person_tmdb_id: identity.person_tmdb_id,
        person_name: metadata.person_name,
        was_held: false,
        current_owner: null,
        points_cents: 0,
        lines: new Map()
      };
      candidates.set(key, candidate);
    } else {
      if (!candidate.film_title && metadata.film_title) {
        candidate.film_title = metadata.film_title;
      }
      if (!candidate.person_name && metadata.person_name) {
        candidate.person_name = metadata.person_name;
      }
      if (!candidate.film_poster_url && metadata.film_poster_url) {
        candidate.film_poster_url = metadata.film_poster_url;
      }
    }
    return candidate;
  };

  for (const selection of selections) {
    const category = categoryById.get(selection.circuit_category_id);
    if (!category) throw internalError();
    ensureCandidate(
      {
        circuit_category_id: selection.circuit_category_id,
        film_tmdb_id: selection.film_tmdb_id,
        person_tmdb_id: selection.person_tmdb_id
      },
      {
        category_name: category.name,
        category_kind: category.kind,
        film_title: selection.film_title,
        film_release_year: selection.film_release_year,
        film_poster_url: selection.film_poster_url,
        person_name: selection.person_name
      }
    );
  }

  const candidateBySelectionId = new Map<number, CandidateBuilder>();
  for (const selection of selections) {
    const candidate = candidates.get(
      circuitCandidateKey({
        circuit_category_id: selection.circuit_category_id,
        film_tmdb_id: selection.film_tmdb_id,
        person_tmdb_id: selection.person_tmdb_id
      })
    );
    if (candidate) candidateBySelectionId.set(selection.id, candidate);
  }
  for (const ownership of ownershipHistory) {
    const candidate = candidateBySelectionId.get(ownership.selection_id);
    if (!candidate) throw internalError();
    candidate.was_held = true;
  }
  for (const ownership of openOwnerships) {
    const candidate = candidateBySelectionId.get(ownership.selection_id);
    const member = memberById.get(ownership.member_id);
    if (!candidate || !member) throw internalError();
    candidate.current_owner = member;
  }

  const facts = officialNominations.flatMap((nomination) => {
    const filmTmdbId = nomination.film_tmdb_id;
    if (filmTmdbId === null) return [];
    const category = categoryById.get(nomination.circuit_category_id);
    if (!category) throw internalError();
    const people =
      nomination.category_kind === "ACTING"
        ? nomination.people
        : [{ tmdb_id: null, name: null }];
    return people.flatMap((person) => {
      if (nomination.category_kind === "ACTING" && person.tmdb_id === null) return [];
      const identity = {
        circuit_category_id: nomination.circuit_category_id,
        film_tmdb_id: filmTmdbId,
        person_tmdb_id: person.tmdb_id
      };
      ensureCandidate(identity, {
        category_name: category.name,
        category_kind: category.kind,
        film_title: nomination.film_title,
        film_release_year: nomination.film_release_year,
        film_poster_url: nomination.film_poster_url,
        person_name: person.name
      });
      const ceremony = ceremonyById.get(nomination.ceremony_id);
      if (!ceremony) throw internalError();
      return [
        {
          ...identity,
          ceremony_id: nomination.ceremony_id,
          ceremony_name: ceremony.ceremony_name,
          circuit_event_id: ceremony.circuit_event_id,
          nominations_on: ceremony.nominations_on,
          results_on: resultsDateOf(ceremony.starts_at),
          is_winner: nomination.is_winner
        }
      ];
    });
  });
  const pointLines = circuitCandidatePoints(
    facts,
    {
      nomination_points: circuitLeague.nomination_points,
      win_bonus_points: circuitLeague.win_bonus_points,
      event_weights: enabledEvents,
      category_weights: categoryWeights
    },
    now
  );
  for (const pointLine of pointLines) {
    const candidate = candidates.get(pointLine.candidate_key);
    if (!candidate) throw internalError();
    const line = lineFor(candidate, pointLine);
    line.candidate_points_cents = cents(pointLine.points);
    candidate.points_cents += cents(pointLine.points);
  }

  for (const entry of entries) {
    const candidate = candidateBySelectionId.get(entry.selection_id);
    const member = memberById.get(entry.member_id);
    if (!candidate || !member) throw internalError();
    const ceremony = ceremonyById.get(entry.ceremony_id);
    const line = lineFor(candidate, {
      ceremony_id: entry.ceremony_id,
      ceremony_name: ceremony?.ceremony_name ?? null,
      kind: entry.kind
    });
    const memberLine = line.members.get(entry.member_id) ?? {
      member,
      points_cents: 0
    };
    memberLine.points_cents += cents(entry.points);
    line.members.set(entry.member_id, memberLine);
    line.credited_points_cents += cents(entry.points);
  }

  const ceremonyOrder = ceremonyOrderOf(enabledCeremonies);
  const sortedLines = compareLines(ceremonyOrder);
  return {
    candidates: [...candidates.values()]
      .map((candidate) => ({
        key: candidate.key,
        category: {
          id: candidate.circuit_category_id,
          name: candidate.category_name,
          kind: candidate.category_kind
        },
        film: {
          tmdb_id: candidate.film_tmdb_id,
          title: candidate.film_title,
          release_year: candidate.film_release_year,
          poster_url: candidate.film_poster_url
        },
        performer:
          candidate.person_tmdb_id === null
            ? null
            : {
                tmdb_id: candidate.person_tmdb_id,
                name: candidate.person_name ?? ""
              },
        points: candidate.points_cents / 100,
        owner: candidate.current_owner,
        ownership_status: candidate.current_owner
          ? ("CURRENT" as const)
          : candidate.was_held
            ? ("FORMER" as const)
            : ("NEVER" as const),
        score_breakdown: [...candidate.lines.values()].sort(sortedLines).map((line) => ({
          ceremony_id: line.ceremony_id,
          ceremony_name: line.ceremony_name,
          kind: line.kind,
          candidate_points: line.candidate_points_cents / 100,
          credited_points: roundPoints(line.credited_points_cents / 100),
          members: [...line.members.values()].map((item) => ({
            ...item.member,
            points: roundPoints(item.points_cents / 100)
          }))
        }))
      }))
      .sort(
        (a, b) =>
          a.category.name.localeCompare(b.category.name) ||
          a.film.title.localeCompare(b.film.title)
      )
  };
}
