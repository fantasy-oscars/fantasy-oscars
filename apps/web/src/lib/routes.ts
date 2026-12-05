export function slugifyPathSegment(value: string | null | undefined): string {
  const normalized = (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "item";
}

export function parsePositiveIntParam(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isInteger(parsed)) return null;
  return parsed;
}

export function leaguePath(input: {
  leagueId: number;
  leagueName?: string | null;
}): string {
  return `/leagues/${input.leagueId}/${slugifyPathSegment(input.leagueName ?? "")}`;
}

export function leagueSeasonCreatePath(input: {
  leagueId: number;
  leagueName?: string | null;
}): string {
  return `${leaguePath(input)}/seasons/new`;
}

export function ceremonyCodeSlug(ceremonyCode: string | null | undefined): string {
  return slugifyPathSegment(ceremonyCode ?? "ceremony");
}

export function seasonPath(input: {
  leagueId: number;
  leagueName?: string | null;
  ceremonyCode: string | null | undefined;
  ceremonyId?: number | null;
}): string {
  return `/leagues/${input.leagueId}/${slugifyPathSegment(input.leagueName ?? "")}/${ceremonyCodeSlug(
    input.ceremonyCode ?? (input.ceremonyId ? String(input.ceremonyId) : "ceremony")
  )}`;
}

/**
 * A league's competition in one Circuit. Players see it as a full awards
 * season, so its URL sits under the league's seasons and never says "circuit".
 */
export function circuitLeaguePath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${leaguePath(input)}/seasons/full/${input.circuitLeagueId}`;
}

/** A member's roster in a league's season; no member shows the viewer's own. */
export function circuitRosterPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
  memberUserId?: number | null;
}): string {
  const base = `${circuitLeaguePath(input)}/roster`;
  return input.memberUserId ? `${base}?member=${input.memberUserId}` : base;
}

/** The transaction log of a league's season. */
export function circuitTransactionsPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/transactions`;
}

/** The candidate table for a league's season. */
export function circuitCandidatesPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/candidates`;
}

/** The rules of a league's season: ownership instant, window rule and its settings. */
export function circuitRulesPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/rules`;
}

/** The timeline of a league's season: scoring days and the add/drop windows they open. */
export function circuitTimelinePath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/timeline`;
}

/** Waiver claims, priority, chips and results of a league's season. */
export function circuitWaiversPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/waivers`;
}

/** Cumulative standings of a league's season. */
export function circuitStandingsPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/standings`;
}

/** One ceremony's points per member in a league's season. */
export function circuitCeremonyPointsPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
  ceremonyId: number;
}): string {
  return `${circuitStandingsPath(input)}/${input.ceremonyId}`;
}

/** The draft of a league's season: the lobby before it starts, then the room. */
export function circuitDraftPath(input: {
  leagueId: number;
  leagueName?: string | null;
  circuitLeagueId: number;
}): string {
  return `${circuitLeaguePath(input)}/draft`;
}
