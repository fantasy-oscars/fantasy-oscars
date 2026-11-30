import { sqlNorm } from "../../domain/search.js";
import { type DbClient, query } from "../db.js";

/*
 * Invites to a Circuit league (migration 035). A PLACEHOLDER is a shareable
 * link claimed by token; a USER_TARGETED invite names one user.
 */

export type CircuitInviteKind = "PLACEHOLDER" | "USER_TARGETED";
export type CircuitInviteStatus = "PENDING" | "CLAIMED" | "REVOKED" | "DECLINED";

export type CircuitInviteRow = {
  id: number;
  circuit_league_id: number;
  intended_user_id: number | null;
  intended_username: string | null;
  kind: CircuitInviteKind;
  status: CircuitInviteStatus;
  label: string | null;
  created_by_user_id: number;
  claimed_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type CircuitInboxInviteRow = CircuitInviteRow & {
  league_id: number;
  league_name: string;
  circuit_name: string;
};

const COLUMNS = `
  i.id::int,
  i.circuit_league_id::int,
  i.intended_user_id::int,
  u.username AS intended_username,
  i.kind,
  i.status,
  i.label,
  i.created_by_user_id::int,
  i.claimed_at,
  i.created_at,
  i.updated_at`;

const FROM = `
  FROM circuit_league_invite i
  LEFT JOIN app_user u ON u.id = i.intended_user_id`;

/** Pending invites of the league, newest first. */
export async function listPendingCircuitInvites(
  client: DbClient,
  circuitLeagueId: number
): Promise<CircuitInviteRow[]> {
  const { rows } = await query<CircuitInviteRow>(
    client,
    `SELECT ${COLUMNS} ${FROM}
     WHERE i.circuit_league_id = $1 AND i.status = 'PENDING'
     ORDER BY i.created_at DESC, i.id DESC`,
    [circuitLeagueId]
  );
  return rows;
}

/** Inserts a link invite; null when the token hash collides. */
export async function insertCircuitLinkInvite(
  client: DbClient,
  input: {
    circuit_league_id: number;
    token_hash: string;
    label: string | null;
    created_by_user_id: number;
  }
): Promise<number | null> {
  const { rows } = await query<{ id: number }>(
    client,
    `INSERT INTO circuit_league_invite
       (circuit_league_id, token_hash, kind, label, created_by_user_id)
     VALUES ($1, $2, 'PLACEHOLDER', $3, $4)
     ON CONFLICT (token_hash) DO NOTHING
     RETURNING id::int`,
    [input.circuit_league_id, input.token_hash, input.label, input.created_by_user_id]
  );
  return rows[0]?.id ?? null;
}

/** Inserts a user invite; false when one is already pending for that user. */
export async function insertCircuitUserInvite(
  client: DbClient,
  input: {
    circuit_league_id: number;
    intended_user_id: number;
    created_by_user_id: number;
  }
): Promise<boolean> {
  const res = await query(
    client,
    `INSERT INTO circuit_league_invite
       (circuit_league_id, intended_user_id, kind, created_by_user_id)
     VALUES ($1, $2, 'USER_TARGETED', $3)
     ON CONFLICT (circuit_league_id, intended_user_id)
       WHERE kind = 'USER_TARGETED' AND status = 'PENDING'
       DO NOTHING`,
    [input.circuit_league_id, input.intended_user_id, input.created_by_user_id]
  );
  return (res.rowCount ?? 0) > 0;
}

/** Revokes one pending invite of the league; false when there was none. */
export async function revokeCircuitInvite(
  client: DbClient,
  circuitLeagueId: number,
  inviteId: number
): Promise<boolean> {
  const res = await query(
    client,
    `UPDATE circuit_league_invite
     SET status = 'REVOKED'
     WHERE id = $1 AND circuit_league_id = $2 AND status = 'PENDING'`,
    [inviteId, circuitLeagueId]
  );
  return (res.rowCount ?? 0) > 0;
}

/** Revokes every pending invite of the league, when its membership closes. */
export async function revokePendingCircuitInvites(
  client: DbClient,
  circuitLeagueId: number
): Promise<void> {
  await query(
    client,
    `UPDATE circuit_league_invite
     SET status = 'REVOKED'
     WHERE circuit_league_id = $1 AND status = 'PENDING'`,
    [circuitLeagueId]
  );
}

/** A pending link invite by token hash, locked for the claim. */
export async function lockPendingCircuitLinkInvite(
  client: DbClient,
  tokenHash: string
): Promise<{ id: number; circuit_league_id: number } | null> {
  const { rows } = await query<{ id: number; circuit_league_id: number }>(
    client,
    `SELECT id::int, circuit_league_id::int
     FROM circuit_league_invite
     WHERE token_hash = $1 AND kind = 'PLACEHOLDER' AND status = 'PENDING'
     FOR UPDATE`,
    [tokenHash]
  );
  return rows[0] ?? null;
}

/** A pending invite addressed to the user, locked for the answer. */
export async function lockPendingCircuitUserInvite(
  client: DbClient,
  inviteId: number,
  userId: number
): Promise<{ id: number; circuit_league_id: number } | null> {
  const { rows } = await query<{ id: number; circuit_league_id: number }>(
    client,
    `SELECT id::int, circuit_league_id::int
     FROM circuit_league_invite
     WHERE id = $1 AND intended_user_id = $2
       AND kind = 'USER_TARGETED' AND status = 'PENDING'
     FOR UPDATE`,
    [inviteId, userId]
  );
  return rows[0] ?? null;
}

/** Records the answer to a pending invite. */
export async function answerCircuitInvite(
  client: DbClient,
  inviteId: number,
  userId: number,
  status: "CLAIMED" | "DECLINED"
): Promise<void> {
  await query(
    client,
    `UPDATE circuit_league_invite
     SET status = $3, claimed_by_user_id = $2, claimed_at = now()
     WHERE id = $1 AND status = 'PENDING'`,
    [inviteId, userId, status]
  );
}

/**
 * The user's pending invites to seasons still open to new players, newest
 * first, with the league and season names.
 */
export async function listCircuitInboxInvites(
  client: DbClient,
  userId: number
): Promise<CircuitInboxInviteRow[]> {
  const { rows } = await query<CircuitInboxInviteRow>(
    client,
    `SELECT ${COLUMNS},
            l.id::int AS league_id,
            l.name AS league_name,
            c.name AS circuit_name
     ${FROM}
     JOIN circuit_league cl ON cl.id = i.circuit_league_id
     JOIN circuit c ON c.id = cl.circuit_id
     JOIN league l ON l.id = cl.league_id
     WHERE i.intended_user_id = $1
       AND i.kind = 'USER_TARGETED'
       AND i.status = 'PENDING'
       AND cl.status = 'SETUP'
       AND l.deleted_at IS NULL
     ORDER BY i.created_at DESC, i.id DESC`,
    [userId]
  );
  return rows;
}

/**
 * Users matching the search who are not yet in the season, for the invite
 * picker. `likeRaw` and `likeNorm` are escaped LIKE patterns, the second over
 * the normalised query.
 */
export async function searchCircuitInvitees(
  client: DbClient,
  input: {
    circuitLeagueId: number;
    excludeUserId: number;
    likeRaw: string;
    likeNorm: string;
  }
): Promise<Array<{ id: number; username: string }>> {
  const { rows } = await query<{ id: number; username: string }>(
    client,
    `SELECT u.id::int, u.username
     FROM app_user u
     WHERE (u.username ILIKE $1 ESCAPE '\\' OR ${sqlNorm("u.username")} LIKE $2 ESCAPE '\\')
       AND u.id <> $4
       AND u.deleted_at IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM circuit_league_member m
         WHERE m.circuit_league_id = $3 AND m.user_id = u.id
       )
     ORDER BY u.created_at DESC
     LIMIT 25`,
    [input.likeRaw, input.likeNorm, input.circuitLeagueId, input.excludeUserId]
  );
  return rows;
}

/** A user who can be invited, by id or by username (any case). */
export async function findInvitableUser(
  client: DbClient,
  ref: { userId: number | null; username: string | null }
): Promise<{ id: number; username: string } | null> {
  const { rows } = await query<{ id: number; username: string }>(
    client,
    `SELECT id::int, username
     FROM app_user
     WHERE deleted_at IS NULL
       AND (id = $1 OR ($1::bigint IS NULL AND lower(username) = lower($2)))`,
    [ref.userId, ref.username]
  );
  return rows[0] ?? null;
}
