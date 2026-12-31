import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrations, startTestDatabase } from "../../db.js";
import { insertUser } from "../../factories/db.js";

const MIGRATION = "038_appearance_pool_filter.sql";

const CASES: Array<{ username: string; before: string | null; after: string }> = [
  { username: "was_light", before: "light", after: "light" },
  { username: "was_dark", before: "dark", after: "dark" },
  { username: "was_theme", before: "theme", after: "either" },
  { username: "was_unset", before: null, after: "either" }
];

// Rows written while the column held the old mode preference, then migrated.
describe("038 appearance pool filter migration", () => {
  let db: Awaited<ReturnType<typeof startTestDatabase>>;

  beforeAll(async () => {
    db = await startTestDatabase({ migrateBefore: MIGRATION });
    for (const { username, before } of CASES) {
      const user = await insertUser(db.pool, { username });
      await db.pool.query(
        `UPDATE app_user SET mode_preference = $2, single_mode_policy = 'exclude'
         WHERE id = $1`,
        [user.id, before]
      );
    }
    await applyMigrations(db.pool);
  }, 120_000);

  afterAll(async () => {
    if (db) await db.stop();
  });

  it("maps light, dark, theme and NULL to light, dark, either and either", async () => {
    const { rows } = await db.pool.query<{
      username: string;
      mode_preference: string;
    }>(`SELECT username, mode_preference FROM app_user`);
    const stored = Object.fromEntries(rows.map((r) => [r.username, r.mode_preference]));
    expect(stored).toEqual(Object.fromEntries(CASES.map((c) => [c.username, c.after])));
  });

  it("drops the single-mode policy column", async () => {
    const { rows } = await db.pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'app_user' AND column_name = 'single_mode_policy'`
    );
    expect(rows).toEqual([]);
  });

  it("defaults new users to either and accepts nothing else", async () => {
    const user = await insertUser(db.pool, { username: "newcomer" });
    const { rows } = await db.pool.query(
      `SELECT mode_preference FROM app_user WHERE id = $1`,
      [user.id]
    );
    expect(rows[0]).toEqual({ mode_preference: "either" });
    for (const bad of ["theme", null]) {
      await expect(
        db.pool.query(`UPDATE app_user SET mode_preference = $2 WHERE id = $1`, [
          user.id,
          bad
        ])
      ).rejects.toThrow();
    }
  });
});
