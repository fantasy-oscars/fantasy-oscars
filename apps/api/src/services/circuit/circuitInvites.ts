import crypto from "crypto";
import type { Pool } from "pg";
import { type DbClient, runInTransaction } from "../../data/db.js";
import {
  answerCircuitInvite,
  findInvitableUser,
  insertCircuitLinkInvite,
  insertCircuitUserInvite,
  listCircuitInboxInvites,
  listPendingCircuitInvites,
  lockPendingCircuitLinkInvite,
  lockPendingCircuitUserInvite,
  revokeCircuitInvite,
  searchCircuitInvitees,
  type CircuitInviteRow
} from "../../data/repositories/circuitInviteRepository.js";
import { listCircuitLeagueMembers } from "../../data/repositories/circuitLeagueRepository.js";
import { assertCircuitLeagueOpen } from "../../domain/circuitLeague.js";
import { escapeLike, normalizeForSearch } from "../../domain/search.js";
import { AppError, validationError } from "../../errors.js";
import {
  admitInvitedMember,
  requireCommissioner,
  requireVisibleCircuitLeague,
  type Viewer
} from "./circuitLeagues.js";

/*
 * Invites to a Circuit competition. The commissioner invites players by
 * username (the invite lands in their inbox) or by a single-use link. Claiming
 * either joins the league if needed, then the competition, through the same
 * lock and guard as joining (admitInvitedMember). Invites are only issued and
 * claimed while the competition is open; locking it revokes the rest.
 */

const INVITE_NOT_FOUND = () =>
  new AppError("INVITE_NOT_FOUND", 404, "Invite not found or already claimed");

function publicInvite(row: CircuitInviteRow) {
  return {
    id: row.id,
    circuit_league_id: row.circuit_league_id,
    kind: row.kind,
    status: row.status,
    label: row.label,
    username: row.intended_username,
    created_at: row.created_at
  };
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** The competition, for its commissioner, while it still takes players. */
async function requireOpenForInvites(tx: DbClient, id: number, viewer: Viewer) {
  const found = await requireVisibleCircuitLeague(tx, id, viewer);
  requireCommissioner(found.league, found.member, viewer.userId);
  assertCircuitLeagueOpen(found.circuitLeague);
  return found;
}

async function pendingInvites(client: DbClient, id: number) {
  const rows = await listPendingCircuitInvites(client, id);
  return rows.map(publicInvite);
}

// ---------------------------------------------------------------------------
// Commissioner
// ---------------------------------------------------------------------------

/** Pending invites, newest first. Commissioners only. */
export async function listCircuitInvites(pool: Pool, id: number, viewer: Viewer) {
  const { league, member } = await requireVisibleCircuitLeague(pool, id, viewer);
  requireCommissioner(league, member, viewer.userId);
  return { invites: await pendingInvites(pool, id) };
}

/**
 * Creates a single-use invite link. The token is returned once; only its hash
 * is stored.
 */
export async function createCircuitLinkInvite(
  pool: Pool,
  id: number,
  viewer: Viewer,
  label: string | null
) {
  await requireOpenForInvites(pool, id, viewer);
  const trimmed = label?.trim() || null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const token = crypto.randomBytes(24).toString("base64url");
    const inviteId = await insertCircuitLinkInvite(pool, {
      circuit_league_id: id,
      token_hash: hashToken(token),
      label: trimmed,
      created_by_user_id: viewer.userId
    });
    if (inviteId !== null) {
      return { invite_id: inviteId, token, invites: await pendingInvites(pool, id) };
    }
  }
  throw new AppError("INTERNAL_ERROR", 500, "Could not create an invite link");
}

/** Invites one user by id or username; a repeat invite is a no-op. */
export async function createCircuitUserInvite(
  pool: Pool,
  id: number,
  viewer: Viewer,
  ref: { userId: number | null; username: string | null }
) {
  if (ref.userId === null && !ref.username?.trim()) {
    throw validationError("Choose a player to invite", ["username"]);
  }
  const created = await runInTransaction(pool, async (tx) => {
    await requireOpenForInvites(tx, id, viewer);
    const user = await findInvitableUser(tx, {
      userId: ref.userId,
      username: ref.username?.trim() ?? null
    });
    if (!user) throw new AppError("USER_NOT_FOUND", 404, "No player has that username");
    if (user.id === viewer.userId) {
      throw new AppError("SELF_INVITE_NOT_ALLOWED", 409, "You can't invite yourself");
    }
    const members = await listCircuitLeagueMembers(tx, id);
    if (members.some((m) => m.user_id === user.id)) {
      throw new AppError(
        "USER_ALREADY_MEMBER",
        409,
        "That player is already in this season"
      );
    }
    return insertCircuitUserInvite(tx, {
      circuit_league_id: id,
      intended_user_id: user.id,
      created_by_user_id: viewer.userId
    });
  });
  return { created, invites: await pendingInvites(pool, id) };
}

/** Revokes a pending invite. */
export async function revokeCircuitInviteFor(
  pool: Pool,
  id: number,
  viewer: Viewer,
  inviteId: number
) {
  const { league, member } = await requireVisibleCircuitLeague(pool, id, viewer);
  requireCommissioner(league, member, viewer.userId);
  if (!(await revokeCircuitInvite(pool, id, inviteId))) throw INVITE_NOT_FOUND();
  return { invites: await pendingInvites(pool, id) };
}

/** Players matching the search who are not in the competition yet. */
export async function searchCircuitInviteesFor(
  pool: Pool,
  id: number,
  viewer: Viewer,
  q: string
) {
  await requireOpenForInvites(pool, id, viewer);
  const normalized = normalizeForSearch(q);
  if (!normalized) return { users: [] };
  const users = await searchCircuitInvitees(pool, {
    circuitLeagueId: id,
    excludeUserId: viewer.userId,
    likeRaw: `%${escapeLike(q)}%`,
    likeNorm: `%${escapeLike(normalized)}%`
  });
  return { users };
}

// ---------------------------------------------------------------------------
// Invitee
// ---------------------------------------------------------------------------

type Claim = { id: number; circuit_league_id: number };

async function claim(tx: DbClient, invite: Claim, userId: number) {
  const { league, added } = await admitInvitedMember(
    tx,
    invite.circuit_league_id,
    userId
  );
  await answerCircuitInvite(tx, invite.id, userId, "CLAIMED");
  return {
    circuit_league_id: invite.circuit_league_id,
    league_id: league.id,
    league_name: league.name,
    already_member: !added
  };
}

/** Claims a link invite. */
export async function acceptCircuitInviteByToken(
  pool: Pool,
  token: string,
  viewer: Viewer
) {
  return runInTransaction(pool, async (tx) => {
    const invite = await lockPendingCircuitLinkInvite(tx, hashToken(token));
    if (!invite) throw INVITE_NOT_FOUND();
    return claim(tx, invite, viewer.userId);
  });
}

/** Declines a link invite; it cannot be used again. */
export async function declineCircuitInviteByToken(
  pool: Pool,
  token: string,
  viewer: Viewer
) {
  await runInTransaction(pool, async (tx) => {
    const invite = await lockPendingCircuitLinkInvite(tx, hashToken(token));
    if (!invite) throw INVITE_NOT_FOUND();
    await answerCircuitInvite(tx, invite.id, viewer.userId, "DECLINED");
  });
  return { declined: true };
}

/** Accepts an invite addressed to the viewer. */
export async function acceptCircuitUserInvite(
  pool: Pool,
  inviteId: number,
  viewer: Viewer
) {
  return runInTransaction(pool, async (tx) => {
    const invite = await lockPendingCircuitUserInvite(tx, inviteId, viewer.userId);
    if (!invite) throw INVITE_NOT_FOUND();
    return claim(tx, invite, viewer.userId);
  });
}

/** Declines an invite addressed to the viewer. */
export async function declineCircuitUserInvite(
  pool: Pool,
  inviteId: number,
  viewer: Viewer
) {
  await runInTransaction(pool, async (tx) => {
    const invite = await lockPendingCircuitUserInvite(tx, inviteId, viewer.userId);
    if (!invite) throw INVITE_NOT_FOUND();
    await answerCircuitInvite(tx, invite.id, viewer.userId, "DECLINED");
  });
  return { declined: true };
}

/** The viewer's pending invites to competitions still taking players. */
export async function listCircuitInbox(pool: Pool, viewer: Viewer) {
  const rows = await listCircuitInboxInvites(pool, viewer.userId);
  return {
    invites: rows.map((row) => ({
      id: row.id,
      circuit_league_id: row.circuit_league_id,
      league_id: row.league_id,
      league_name: row.league_name,
      season_name: row.circuit_name,
      created_at: row.created_at
    }))
  };
}
