import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrations, startTestDatabase } from "../../db.js";
import { insertFilm, insertLeague, insertUser } from "../../factories/db.js";

const MIGRATION = "037_circuit_waiver_resolution_instant.sql";

// Pacific midnight is 08:00 UTC in December (PST).
const at = (iso: string) => new Date(iso);

type Tx = { occurred_at: Date };
type Interval = { acquired_at: Date; released_at: Date | null };

// Rows written by the code before WAIVER transactions were stamped at the
// resolution instant, then migrated.
describe("037 circuit waiver resolution instant migration", () => {
  let db: Awaited<ReturnType<typeof startTestDatabase>>;
  let circuitLeagueId = 0;
  const waiver = { late: 0, onTime: 0, blocked: 0 };
  const memberIds: number[] = [];
  const selections: number[] = [];

  async function seedTransaction(
    kind: string,
    memberId: number,
    occurredAt: Date,
    add: number | null,
    drop: number | null,
    claimId: number | null = null
  ) {
    const { rows } = await db.pool.query<{ id: number }>(
      `INSERT INTO circuit_transaction
         (circuit_league_id, member_id, kind, add_selection_id, drop_selection_id,
          claim_id, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id::int`,
      [circuitLeagueId, memberId, kind, add, drop, claimId, occurredAt]
    );
    return rows[0]!.id;
  }

  // An interval is opened by `acquiredTx`, and closed by `releasedTx` if given.
  async function seedInterval(
    memberId: number,
    selectionId: number,
    acquiredAt: Date,
    acquiredTx: number,
    released: { at: Date; tx: number } | null = null
  ) {
    await db.pool.query(
      `INSERT INTO circuit_ownership
         (circuit_league_id, member_id, selection_id, acquired_at,
          acquired_transaction_id, released_at, released_transaction_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        circuitLeagueId,
        memberId,
        selectionId,
        acquiredAt,
        acquiredTx,
        released?.at ?? null,
        released?.tx ?? null
      ]
    );
  }

  // One WON claim in its own run, and the WAIVER transaction it made.
  async function seedWaiver(opts: {
    windowStart: string;
    windowEnd: string;
    memberId: number;
    add: number;
    drop: number;
    stampedAt: Date;
  }) {
    const run = await db.pool.query<{ id: number }>(
      `INSERT INTO circuit_waiver_run
         (circuit_league_id, window_starts_on, window_ends_on, status, completed_at,
          priority_before, priority_after)
       VALUES ($1, $2, $3, 'COMPLETED', $4, '[]', '[]') RETURNING id::int`,
      [circuitLeagueId, opts.windowStart, opts.windowEnd, opts.stampedAt]
    );
    const claim = await db.pool.query<{ id: number }>(
      `INSERT INTO circuit_waiver_claim
         (circuit_league_id, member_id, window_starts_on, selection_id,
          drop_selection_id, rank, status, run_id)
       VALUES ($1, $2, $3, $4, $5, 1, 'WON', $6) RETURNING id::int`,
      [
        circuitLeagueId,
        opts.memberId,
        opts.windowStart,
        opts.add,
        opts.drop,
        run.rows[0]!.id
      ]
    );
    return seedTransaction(
      "WAIVER",
      opts.memberId,
      opts.stampedAt,
      opts.add,
      opts.drop,
      claim.rows[0]!.id
    );
  }

  beforeAll(async () => {
    db = await startTestDatabase({ migrateBefore: MIGRATION });
    const pool = db.pool;

    const alice = await insertUser(pool, { username: "alice" });
    const bob = await insertUser(pool, { username: "bob" });
    const league = await insertLeague(pool, { created_by_user_id: alice.id });
    const circuit = await pool.query<{ id: number }>(
      `INSERT INTO circuit (code, name, status, activated_at)
       VALUES ('awards', 'Awards', 'ACTIVE', now()) RETURNING id::int`
    );
    const category = await pool.query<{ id: number }>(
      `INSERT INTO circuit_category (circuit_id, code, name, kind, sort_index)
       VALUES ($1, 'picture', 'Picture', 'FILM', 0) RETURNING id::int`,
      [circuit.rows[0]!.id]
    );
    const created = await pool.query<{ id: number }>(
      `INSERT INTO circuit_league
         (circuit_id, league_id, status, roster_size, initialized_at, created_by_user_id)
       VALUES ($1, $2, 'IN_SEASON', 6, now(), $3) RETURNING id::int`,
      [circuit.rows[0]!.id, league.id, alice.id]
    );
    circuitLeagueId = created.rows[0]!.id;
    for (const [i, user] of [alice, bob].entries()) {
      const { rows } = await pool.query<{ id: number }>(
        `INSERT INTO circuit_league_member (circuit_league_id, user_id, waiver_priority)
         VALUES ($1, $2, $3) RETURNING id::int`,
        [circuitLeagueId, user.id, i + 1]
      );
      memberIds.push(rows[0]!.id);
    }
    for (let i = 0; i < 8; i += 1) {
      const film = await insertFilm(pool);
      const { rows } = await pool.query<{ id: number }>(
        `INSERT INTO circuit_selection (circuit_category_id, film_tmdb_id, film_id)
         VALUES ($1, $2, $3) RETURNING id::int`,
        [category.rows[0]!.id, film.id, film.id]
      );
      selections.push(rows[0]!.id);
    }
    const [alicem, bobm] = memberIds as [number, number];
    const [s0, s1, s2, s3, s4, s5] = selections as [
      number,
      number,
      number,
      number,
      number,
      number
    ];
    const start = at("2026-12-01T20:00:00Z");

    // Late run: the window resolves Dec 6 00:00 Pacific, the run came 5 s
    // after. Alice adds s1 and drops s0.
    const held0 = await seedTransaction("FREE_AGENT", alicem, start, s0, null);
    const lateRunAt = at("2026-12-06T08:00:05Z");
    waiver.late = await seedWaiver({
      windowStart: "2026-12-04",
      windowEnd: "2026-12-05",
      memberId: alicem,
      add: s1,
      drop: s0,
      stampedAt: lateRunAt
    });
    await seedInterval(alicem, s0, start, held0, { at: lateRunAt, tx: waiver.late });
    await seedInterval(alicem, s1, lateRunAt, waiver.late);

    // Correct run: stamped at its resolution instant (Dec 12 00:00 Pacific).
    const onTimeAt = at("2026-12-12T08:00:00Z");
    const held2 = await seedTransaction("FREE_AGENT", bobm, start, s2, null);
    waiver.onTime = await seedWaiver({
      windowStart: "2026-12-10",
      windowEnd: "2026-12-11",
      memberId: bobm,
      add: s3,
      drop: s2,
      stampedAt: onTimeAt
    });
    await seedInterval(bobm, s2, start, held2, { at: onTimeAt, tx: waiver.onTime });
    await seedInterval(bobm, s3, onTimeAt, waiver.onTime);

    // Unsafe run: resolves Dec 16 00:00 Pacific. Bob dropped s4 at 00:30,
    // and the run (01:00) then gave it to Alice. Moving the run to 00:00
    // would have two owners of s4 between 00:00 and 00:30.
    const held4 = await seedTransaction("FREE_AGENT", bobm, start, s4, null);
    const held5 = await seedTransaction("FREE_AGENT", alicem, start, s5, null);
    const droppedAt = at("2026-12-16T08:30:00Z");
    const dropTx = await seedTransaction("DROP", bobm, droppedAt, null, s4);
    const blockedAt = at("2026-12-16T09:00:00Z");
    waiver.blocked = await seedWaiver({
      windowStart: "2026-12-14",
      windowEnd: "2026-12-15",
      memberId: alicem,
      add: s4,
      drop: s5,
      stampedAt: blockedAt
    });
    await seedInterval(bobm, s4, start, held4, { at: droppedAt, tx: dropTx });
    await seedInterval(alicem, s4, blockedAt, waiver.blocked);
    await seedInterval(alicem, s5, start, held5, { at: blockedAt, tx: waiver.blocked });

    await applyMigrations(pool);
  }, 120_000);

  afterAll(async () => {
    if (db) await db.stop();
  });

  async function transactionOf(id: number) {
    const { rows } = await db.pool.query<Tx>(
      `SELECT occurred_at FROM circuit_transaction WHERE id = $1`,
      [id]
    );
    return rows[0]!;
  }

  async function intervalsOf(transactionId: number) {
    const { rows } = await db.pool.query<Interval>(
      `SELECT acquired_at, released_at FROM circuit_ownership
       WHERE acquired_transaction_id = $1 OR released_transaction_id = $1
       ORDER BY acquired_at`,
      [transactionId]
    );
    return rows;
  }

  it("moves a mis-stamped waiver and its boundaries to the resolution instant", async () => {
    const resolution = at("2026-12-06T08:00:00Z");
    expect((await transactionOf(waiver.late)).occurred_at).toEqual(resolution);
    // The dropped selection's interval closes, and the added one opens, there.
    expect(await intervalsOf(waiver.late)).toEqual([
      { acquired_at: at("2026-12-01T20:00:00Z"), released_at: resolution },
      { acquired_at: resolution, released_at: null }
    ]);
  });

  it("leaves a waiver already stamped at its resolution instant alone", async () => {
    const resolution = at("2026-12-12T08:00:00Z");
    expect((await transactionOf(waiver.onTime)).occurred_at).toEqual(resolution);
    expect(await intervalsOf(waiver.onTime)).toEqual([
      { acquired_at: at("2026-12-01T20:00:00Z"), released_at: resolution },
      { acquired_at: resolution, released_at: null }
    ]);
  });

  it("leaves a run alone when another transaction touched its selection in the gap", async () => {
    const stamped = at("2026-12-16T09:00:00Z");
    expect((await transactionOf(waiver.blocked)).occurred_at).toEqual(stamped);
    expect(await intervalsOf(waiver.blocked)).toEqual([
      { acquired_at: at("2026-12-01T20:00:00Z"), released_at: stamped },
      { acquired_at: stamped, released_at: null }
    ]);
  });

  it("does not touch other transactions and keeps the history guards", async () => {
    const { rows } = await db.pool.query<{ occurred_at: Date }>(
      `SELECT occurred_at FROM circuit_transaction WHERE kind = 'FREE_AGENT'`
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.occurred_at).toEqual(at("2026-12-01T20:00:00Z"));
    }
    await expect(
      db.pool.query(`UPDATE circuit_transaction SET occurred_at = now()`)
    ).rejects.toThrow(/append-only/);
  });
});
