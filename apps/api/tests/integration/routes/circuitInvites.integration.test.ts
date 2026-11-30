import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer } from "../../../src/server.js";
import { startTestDatabase, truncateAllTables } from "../../db.js";
import { insertLeague, insertLeagueMember, insertUser } from "../../factories/db.js";
import { createApiAgent, type ApiAgent } from "../../support/supertest.js";
import { signTestToken } from "../../support/session.js";

let db: Awaited<ReturnType<typeof startTestDatabase>>;
let api: ApiAgent;

const AUTH_SECRET = "test-secret";

type User = { id: number; username: string };
type Invite = {
  id: number;
  kind: "PLACEHOLDER" | "USER_TARGETED";
  status: string;
  label: string | null;
  username: string | null;
};

function auth(user: User) {
  const token = signTestToken(
    { sub: String(user.id), username: user.username },
    AUTH_SECRET
  );
  return { Authorization: `Bearer ${token}` };
}

async function insertCircuit() {
  const { rows } = await db.pool.query<{ id: number }>(
    `INSERT INTO circuit (code, name, status, activated_at)
     VALUES ('c-' || floor(random() * 1e9)::text, 'Awards Season', 'ACTIVE', now())
     RETURNING id::int`
  );
  return rows[0]!.id;
}

async function circuitMemberIds(circuitLeagueId: number) {
  const { rows } = await db.pool.query<{ user_id: number }>(
    `SELECT user_id::int FROM circuit_league_member
     WHERE circuit_league_id = $1 ORDER BY user_id`,
    [circuitLeagueId]
  );
  return rows.map((r) => r.user_id);
}

async function leagueRole(leagueId: number, userId: number) {
  const { rows } = await db.pool.query<{ role: string }>(
    `SELECT role FROM league_member WHERE league_id = $1 AND user_id = $2`,
    [leagueId, userId]
  );
  return rows[0]?.role ?? null;
}

describe("full-season invites", () => {
  let owner: User;
  let member: User;
  let friend: User;
  let stranger: User;
  let leagueId: number;
  let circuitLeagueId: number;

  beforeAll(async () => {
    process.env.PORT = process.env.PORT ?? "3123";
    process.env.AUTH_SECRET = AUTH_SECRET;
    db = await startTestDatabase();
    process.env.DATABASE_URL = db.connectionString;
  }, 120_000);

  afterAll(async () => {
    if (db) await db.stop();
  });

  beforeEach(async () => {
    await truncateAllTables(db.pool);
    // A fresh server per test, so the claim rate limit starts over.
    api = createApiAgent(createServer({ db: db.pool }));
    owner = await insertUser(db.pool, { username: "owner" });
    member = await insertUser(db.pool, { username: "member" });
    friend = await insertUser(db.pool, { username: "Friend" });
    stranger = await insertUser(db.pool, { username: "stranger" });
    const league = await insertLeague(db.pool, { created_by_user_id: owner.id });
    leagueId = league.id;
    await insertLeagueMember(db.pool, {
      league_id: leagueId,
      user_id: owner.id,
      role: "OWNER"
    });
    await insertLeagueMember(db.pool, { league_id: leagueId, user_id: member.id });
    const circuitId = await insertCircuit();
    const res = await api
      .post(`/leagues/${leagueId}/circuits`)
      .set(auth(owner))
      .send({ circuit_id: circuitId });
    expect(res.status).toBe(201);
    circuitLeagueId = res.body.circuit_league.id as number;
  });

  const base = () => `/circuit-leagues/${circuitLeagueId}`;

  async function inviteUser(username: string, as: User = owner) {
    return api.post(`${base()}/user-invites`).set(auth(as)).send({ username });
  }

  async function createLink(label?: string) {
    const res = await api.post(`${base()}/invites`).set(auth(owner)).send({ label });
    expect(res.status).toBe(201);
    return res.body as { invite_id: number; token: string; invites: Invite[] };
  }

  describe("user invites", () => {
    it("lands in the invitee's inbox; accepting joins the league and the season", async () => {
      const created = await inviteUser("friend");
      expect(created.status).toBe(201);
      expect(created.body.invites).toEqual([
        expect.objectContaining({ kind: "USER_TARGETED", username: "Friend" })
      ]);

      const inbox = await api.get("/circuit-invites/inbox").set(auth(friend));
      expect(inbox.status).toBe(200);
      expect(inbox.body.invites).toEqual([
        expect.objectContaining({
          circuit_league_id: circuitLeagueId,
          league_id: leagueId,
          season_name: "Awards Season"
        })
      ]);

      const inviteId = inbox.body.invites[0].id as number;
      const accepted = await api
        .post(`/circuit-invites/${inviteId}/accept`)
        .set(auth(friend));
      expect(accepted.status).toBe(200);
      expect(accepted.body).toMatchObject({
        circuit_league_id: circuitLeagueId,
        league_id: leagueId,
        already_member: false
      });
      expect(await leagueRole(leagueId, friend.id)).toBe("MEMBER");
      expect(await circuitMemberIds(circuitLeagueId)).toContain(friend.id);

      const after = await api.get("/circuit-invites/inbox").set(auth(friend));
      expect(after.body.invites).toEqual([]);
      const again = await api
        .post(`/circuit-invites/${inviteId}/accept`)
        .set(auth(friend));
      expect(again.status).toBe(404);
    });

    it("is a no-op when repeated, and declining leaves membership alone", async () => {
      expect((await inviteUser("friend")).status).toBe(201);
      const repeat = await inviteUser("friend");
      expect(repeat.status).toBe(200);
      expect(repeat.body.invites).toHaveLength(1);

      const inviteId = repeat.body.invites[0].id as number;
      const declined = await api
        .post(`/circuit-invites/${inviteId}/decline`)
        .set(auth(friend));
      expect(declined.status).toBe(200);
      expect(await leagueRole(leagueId, friend.id)).toBeNull();
      expect(await circuitMemberIds(circuitLeagueId)).not.toContain(friend.id);
    });

    it("only the addressee can answer it", async () => {
      await inviteUser("friend");
      const { rows } = await db.pool.query<{ id: number }>(
        `SELECT id::int FROM circuit_league_invite`
      );
      const res = await api
        .post(`/circuit-invites/${rows[0]!.id}/accept`)
        .set(auth(stranger));
      expect(res.status).toBe(404);
    });

    it("refuses unknown users, yourself and existing members", async () => {
      expect((await inviteUser("nobody")).status).toBe(404);
      expect((await inviteUser("owner")).body.error.code).toBe("SELF_INVITE_NOT_ALLOWED");
      // The commissioner joined on creation; add the member too.
      await api.post(`${base()}/join`).set(auth(member));
      const res = await inviteUser("member");
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("USER_ALREADY_MEMBER");
    });

    it("is for commissioners only", async () => {
      expect((await inviteUser("friend", member)).status).toBe(403);
      expect((await api.get(`${base()}/invites`).set(auth(member))).status).toBe(403);
      expect((await api.get(`${base()}/invites`).set(auth(stranger))).status).toBe(404);
    });
  });

  describe("invite links", () => {
    it("is claimed once by token", async () => {
      const { token, invites } = await createLink("For Sam");
      expect(invites).toEqual([
        expect.objectContaining({ kind: "PLACEHOLDER", label: "For Sam", username: null })
      ]);

      const res = await api
        .post(`/circuit-invites/token/${token}/accept`)
        .set(auth(stranger));
      expect(res.status).toBe(200);
      expect(res.body.circuit_league_id).toBe(circuitLeagueId);
      expect(await circuitMemberIds(circuitLeagueId)).toContain(stranger.id);

      const second = await api
        .post(`/circuit-invites/token/${token}/accept`)
        .set(auth(friend));
      expect(second.status).toBe(404);
      const list = await api.get(`${base()}/invites`).set(auth(owner));
      expect(list.body.invites).toEqual([]);
    });

    it("reports an existing member and still uses the link up", async () => {
      await api.post(`${base()}/join`).set(auth(member));
      const { token } = await createLink();
      const res = await api
        .post(`/circuit-invites/token/${token}/accept`)
        .set(auth(member));
      expect(res.status).toBe(200);
      expect(res.body.already_member).toBe(true);
    });

    it("stops working once revoked or declined", async () => {
      const first = await createLink();
      const revoked = await api
        .post(`${base()}/invites/${first.invite_id}/revoke`)
        .set(auth(owner));
      expect(revoked.status).toBe(200);
      expect(
        (await api.post(`/circuit-invites/token/${first.token}/accept`).set(auth(friend)))
          .status
      ).toBe(404);

      const second = await createLink();
      expect(
        (
          await api
            .post(`/circuit-invites/token/${second.token}/decline`)
            .set(auth(friend))
        ).status
      ).toBe(200);
      expect(
        (
          await api
            .post(`/circuit-invites/token/${second.token}/accept`)
            .set(auth(friend))
        ).status
      ).toBe(404);
    });
  });

  describe("locking the season", () => {
    it("revokes pending invites and refuses new ones", async () => {
      const { token } = await createLink();
      await inviteUser("friend");
      const locked = await api.post(`${base()}/initialize`).set(auth(owner));
      expect(locked.status).toBe(200);

      expect(
        (await api.post(`/circuit-invites/token/${token}/accept`).set(auth(stranger)))
          .status
      ).toBe(404);
      const inbox = await api.get("/circuit-invites/inbox").set(auth(friend));
      expect(inbox.body.invites).toEqual([]);

      const refused = await inviteUser("stranger");
      expect(refused.status).toBe(409);
      expect(refused.body.error.code).toBe("CIRCUIT_LEAGUE_LOCKED");
    });
  });

  describe("invitee search", () => {
    it("matches users not yet in the season, excluding the commissioner", async () => {
      const res = await api.get(`${base()}/invitees`).query({ q: "e" }).set(auth(owner));
      expect(res.status).toBe(200);
      const names = (res.body.users as Array<{ username: string }>).map(
        (u) => u.username
      );
      expect(names).toEqual(expect.arrayContaining(["member", "Friend", "stranger"]));
      expect(names).not.toContain("owner");
    });
  });
});
