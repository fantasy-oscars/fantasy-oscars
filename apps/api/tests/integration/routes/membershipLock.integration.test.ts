import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer } from "../../../src/server.js";
import { startTestDatabase, truncateAllTables } from "../../db.js";
import {
  insertCeremony,
  insertDraft,
  insertLeague,
  insertLeagueMember,
  insertNomination,
  insertSeason,
  insertSeasonMember,
  insertUser
} from "../../factories/db.js";
import { signTestToken } from "../../support/session.js";
import { createApiAgent, type ApiAgent } from "../../support/supertest.js";
import { resetAllRateLimiters } from "../../../src/utils/rateLimiter.js";

const secret = "test-secret";
let db: Awaited<ReturnType<typeof startTestDatabase>>;
let api: ApiAgent;

function tokenFor(user: { id: number; username: string }) {
  return signTestToken({ sub: String(user.id), username: user.username }, secret);
}

function postAs(user: { id: number; username: string }, path: string) {
  return api
    .post(path)
    .set("Authorization", `Bearer ${tokenFor(user)}`)
    .set("content-type", "application/json")
    .send({});
}

async function openCeremony(id: number) {
  await db.pool.query(
    `INSERT INTO app_config (id, active_ceremony_id) VALUES (TRUE, $1)
     ON CONFLICT (id) DO UPDATE SET active_ceremony_id = EXCLUDED.active_ceremony_id`,
    [id]
  );
  await db.pool.query(`UPDATE ceremony SET status = 'ACTIVE' WHERE id = $1`, [id]);
}

async function count(sql: string, params: unknown[]) {
  return Number((await db.pool.query(sql, params)).rows[0].n);
}

/** A joinable league (public, not a public-season league) with an extant season. */
async function setupLeague(draftStatus: "PENDING" | "IN_PROGRESS" | null) {
  const ceremony = await insertCeremony(db.pool);
  await openCeremony(ceremony.id);
  const owner = await insertUser(db.pool);
  const league = await insertLeague(db.pool, {
    ceremony_id: ceremony.id,
    created_by_user_id: owner.id,
    is_public: true
  });
  const season = await insertSeason(db.pool, {
    league_id: league.id,
    ceremony_id: ceremony.id
  });
  const draft = draftStatus
    ? await insertDraft(db.pool, {
        league_id: league.id,
        season_id: season.id,
        status: draftStatus
      })
    : null;
  const lm = await insertLeagueMember(db.pool, {
    league_id: league.id,
    user_id: owner.id,
    role: "OWNER"
  });
  await insertSeasonMember(db.pool, {
    season_id: season.id,
    user_id: owner.id,
    league_member_id: lm.id,
    role: "OWNER"
  });
  return { ceremony, owner, league, season, draft };
}

describe("join paths respect the draft's membership lock", () => {
  beforeAll(async () => {
    process.env.PORT = process.env.PORT ?? "3121";
    process.env.AUTH_SECRET = secret;
    db = await startTestDatabase();
    process.env.DATABASE_URL = db.connectionString;
    api = createApiAgent(createServer({ db: db.pool }));
  }, 120_000);

  afterAll(async () => {
    if (db) await db.stop();
  });

  beforeEach(async () => {
    await truncateAllTables(db.pool);
    resetAllRateLimiters();
  });

  it("refuses a league join once the draft has started", async () => {
    const { league, season } = await setupLeague("IN_PROGRESS");
    const joiner = await insertUser(db.pool, { username: "late_joiner" });
    const res = await postAs(joiner, `/leagues/${league.id}/join`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MEMBERSHIP_LOCKED");
    expect(
      await count(`SELECT COUNT(*)::int AS n FROM season_member WHERE user_id = $1`, [
        joiner.id
      ])
    ).toBe(0);
    expect(
      await count(`SELECT COUNT(*)::int AS n FROM league_member WHERE user_id = $1`, [
        joiner.id
      ])
    ).toBe(0);
    expect(season.id).toBeGreaterThan(0);
  });

  it("still lets a user join a league season that has no draft", async () => {
    const { league, season } = await setupLeague(null);
    const joiner = await insertUser(db.pool, { username: "early_joiner" });
    const res = await postAs(joiner, `/leagues/${league.id}/join`);
    expect(res.status).toBe(200);
    expect(
      await count(
        `SELECT COUNT(*)::int AS n FROM season_member WHERE season_id = $1 AND user_id = $2`,
        [season.id, joiner.id]
      )
    ).toBe(1);
  });

  it("refuses a public-season join once the draft has started", async () => {
    const ceremony = await insertCeremony(db.pool);
    await openCeremony(ceremony.id);
    const viewer = await insertUser(db.pool, { username: "viewer" });
    const list = await api
      .get("/seasons/public")
      .set("Authorization", `Bearer ${tokenFor(viewer)}`);
    expect(list.status).toBe(200);
    const seasonId = list.body.seasons[0].season_id as number;
    const leagueId = list.body.seasons[0].league_id as number;
    await db.pool.query(`DELETE FROM draft WHERE season_id = $1`, [seasonId]);
    await insertDraft(db.pool, {
      league_id: leagueId,
      season_id: seasonId,
      status: "IN_PROGRESS"
    });

    const joiner = await insertUser(db.pool, { username: "late_public" });
    const res = await postAs(joiner, `/seasons/public/${seasonId}/join`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MEMBERSHIP_LOCKED");
    expect(
      await count(`SELECT COUNT(*)::int AS n FROM season_member WHERE user_id = $1`, [
        joiner.id
      ])
    ).toBe(0);

    // With no draft row the season stays joinable.
    await db.pool.query(`DELETE FROM draft WHERE season_id = $1`, [seasonId]);
    const ok = await postAs(joiner, `/seasons/public/${seasonId}/join`);
    expect(ok.status).toBe(200);
  });

  it("never leaves a member without a seat when a join races a draft start", async () => {
    for (let round = 0; round < 3; round += 1) {
      const { ceremony, owner, league, season, draft } = await setupLeague("PENDING");
      const second = await insertUser(db.pool);
      const lm = await insertLeagueMember(db.pool, {
        league_id: league.id,
        user_id: second.id
      });
      await insertSeasonMember(db.pool, {
        season_id: season.id,
        user_id: second.id,
        league_member_id: lm.id
      });
      for (let i = 0; i < 6; i += 1)
        await insertNomination(db.pool, { ceremony_id: ceremony.id });
      const joiner = await insertUser(db.pool);

      const [start, join] = await Promise.all([
        postAs(owner, `/drafts/${draft!.id}/start`),
        postAs(joiner, `/leagues/${league.id}/join`)
      ]);
      expect(start.status).toBe(200);
      expect([200, 409]).toContain(join.status);

      const unseated = await count(
        `SELECT COUNT(*)::int AS n
         FROM season_member sm
         LEFT JOIN draft_seat ds
           ON ds.draft_id = $2 AND ds.league_member_id = sm.league_member_id
         WHERE sm.season_id = $1 AND ds.id IS NULL`,
        [season.id, draft!.id]
      );
      expect(unseated).toBe(0);
      const joined = await count(
        `SELECT COUNT(*)::int AS n FROM season_member WHERE season_id = $1 AND user_id = $2`,
        [season.id, joiner.id]
      );
      expect(joined).toBe(join.status === 200 ? 1 : 0);
    }
  });
});
