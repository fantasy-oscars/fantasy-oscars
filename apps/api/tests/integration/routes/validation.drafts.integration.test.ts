import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer } from "../../../src/server.js";
import { startTestDatabase, truncateAllTables } from "../../db.js";
import {
  insertDraft,
  insertLeague,
  insertNomination,
  insertUser
} from "../../factories/db.js";
import { signTestToken } from "../../support/session.js";
import { createApiAgent, type ApiAgent } from "../../support/supertest.js";
import { resetAllRateLimiters } from "../../../src/utils/rateLimiter.js";

type ErrorBody = {
  error: { code: string; message: string; details?: { fields?: string[] } };
};

let db: Awaited<ReturnType<typeof startTestDatabase>>;
let api: ApiAgent;
let token: string;
let adminToken: string;
const secret = "test-secret";

type Method = "get" | "post" | "put";

async function call(
  method: Method,
  path: string,
  body?: unknown,
  auth: boolean | "admin" = true
) {
  const req = api[method](path);
  if (auth) req.set("Authorization", `Bearer ${auth === "admin" ? adminToken : token}`);
  const res = await (body === undefined
    ? req
    : req.set("content-type", "application/json").send(body as object));
  return { status: res.status, json: res.body as ErrorBody };
}

function expectValidation(
  res: { status: number; json: ErrorBody },
  message: string,
  fields?: string[]
) {
  expect(res.status).toBe(400);
  expect(res.json.error.code).toBe("VALIDATION_ERROR");
  expect(res.json.error.message).toBe(message);
  expect(res.json.error.details?.fields).toEqual(fields);
}

describe("request validation: drafts, draft plans, ceremonies, content", () => {
  beforeAll(async () => {
    process.env.PORT = process.env.PORT ?? "3109";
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
    const user = await insertUser(db.pool);
    token = signTestToken({ sub: String(user.id), username: user.username }, secret);
    // The results route is operator-only; the token's role is read from the database.
    const admin = await insertUser(db.pool, { username: "results_admin" });
    await db.pool.query(`UPDATE app_user SET is_admin = TRUE WHERE id = $1`, [admin.id]);
    adminToken = signTestToken(
      { sub: String(admin.id), username: admin.username },
      secret
    );
  });

  describe("drafts", () => {
    it("rejects bad draft ids on every draft route", async () => {
      const routes: Array<[Method, string]> = [
        ["post", "/drafts/abc/start"],
        ["post", "/drafts/abc/pause"],
        ["post", "/drafts/abc/resume"],
        ["post", "/drafts/abc/tick"],
        ["post", "/drafts/abc/override-lock"],
        ["get", "/drafts/abc/snapshot"],
        ["get", "/drafts/abc/export"],
        ["get", "/drafts/abc/standings"],
        ["post", "/drafts/abc/picks"],
        ["get", "/drafts/abc/autodraft"],
        ["post", "/drafts/abc/autodraft"],
        ["post", "/drafts/0/start"],
        ["post", "/drafts/-3/start"],
        ["post", "/drafts/1.5/start"]
      ];
      for (const [method, path] of routes) {
        expectValidation(await call(method, path, {}), "That link doesn't look right", [
          "id"
        ]);
      }
      expectValidation(
        await call("post", "/drafts/abc/results", {}, "admin"),
        "That link doesn't look right",
        ["id"]
      );
    });

    it("rejects invalid create payloads", async () => {
      // The season is validated after the league lookup, so the league must exist.
      const league = await insertLeague(db.pool);
      const missingLeague = "Something went wrong. Please reload and try again.";
      expectValidation(await call("post", "/drafts", {}), missingLeague, ["league_id"]);
      expectValidation(
        await call("post", "/drafts", { league_id: "x", season_id: 1 }),
        missingLeague,
        ["league_id"]
      );
      expectValidation(
        await call("post", "/drafts", { league_id: -2, season_id: 1 }),
        missingLeague,
        ["league_id"]
      );
      const orderMessage = "Only snake drafts are supported right now";
      expectValidation(
        await call("post", "/drafts", {
          league_id: 1,
          season_id: 1,
          draft_order_type: "LINEAR"
        }),
        orderMessage,
        ["draft_order_type"]
      );
      expectValidation(
        await call("post", "/drafts", {
          league_id: 1,
          season_id: 1,
          draft_order_type: 7
        }),
        orderMessage,
        ["draft_order_type"]
      );
      expectValidation(
        await call("post", "/drafts", {
          league_id: 1,
          season_id: 1,
          pick_timer_seconds: -1
        }),
        "Pick timer must be zero or a positive number of seconds",
        ["pick_timer_seconds"]
      );
      expectValidation(
        await call("post", "/drafts", { league_id: league.id, season_id: "abc" }),
        "Something went wrong. Please reload and try again.",
        ["season_id"]
      );
      expectValidation(
        await call("post", "/drafts", { league_id: league.id, season_id: 0 }),
        "Something went wrong. Please reload and try again.",
        ["season_id"]
      );
      expectValidation(
        await call("post", "/drafts", { league_id: league.id }),
        "Something went wrong. Please reload and try again.",
        ["season_id"]
      );
    });

    it("rejects invalid pick payloads", async () => {
      const pick = (body: unknown) => call("post", "/drafts/1/picks", body);
      expectValidation(await pick({ request_id: "r" }), "Choose a nominee", [
        "nomination_id"
      ]);
      expectValidation(
        await pick({ nomination_id: 0, request_id: "r" }),
        "Choose a nominee",
        ["nomination_id"]
      );
      expectValidation(
        await pick({ nomination_id: "x", request_id: "r" }),
        "Choose a nominee",
        ["nomination_id"]
      );
      expectValidation(
        await pick({ nomination_id: 1.5, request_id: "r" }),
        "Choose a nominee",
        ["nomination_id"]
      );
      expectValidation(
        await pick({ nomination_id: 1 }),
        "Something went wrong. Please reload and try again.",
        ["request_id"]
      );
      expectValidation(
        await pick({ nomination_id: 1, request_id: "   " }),
        "Something went wrong. Please reload and try again.",
        ["request_id"]
      );
      expectValidation(
        await pick({ nomination_id: 1, request_id: "x".repeat(129) }),
        "Something went wrong. Please reload and try again.",
        ["request_id"]
      );
    });

    it("rejects invalid override-lock payloads", async () => {
      expectValidation(
        await call("post", "/drafts/1/override-lock", {}),
        "Override must be switched on or off",
        ["allow"]
      );
      expectValidation(
        await call("post", "/drafts/1/override-lock", { allow: "yes" }),
        "Override must be switched on or off",
        ["allow"]
      );
    });

    it("rejects invalid results payloads", async () => {
      expectValidation(
        await call("post", "/drafts/1/results", {}, "admin"),
        "No results were provided",
        ["results"]
      );
      expectValidation(
        await call("post", "/drafts/1/results", { results: "nope" }, "admin"),
        "No results were provided",
        ["results"]
      );
      for (const entry of [
        null,
        { nomination_id: "x", won: true },
        { nomination_id: 1, won: "yes" },
        { nomination_id: 1, won: true, points: "lots" }
      ]) {
        expectValidation(
          await call("post", "/drafts/1/results", { results: [entry] }, "admin"),
          "Some results entries are incomplete or not valid",
          ["results"]
        );
      }
    });

    it("restricts posting results to admins", async () => {
      const league = await insertLeague(db.pool);
      const draft = await insertDraft(db.pool, { league_id: league.id });
      const nomination = await insertNomination(db.pool);
      const body = { results: [{ nomination_id: nomination.id, won: true, points: 2 }] };
      const countRows = async () =>
        Number(
          (await db.pool.query(`SELECT COUNT(*)::int AS n FROM draft_result`)).rows[0].n
        );

      const denied = await call("post", `/drafts/${draft.id}/results`, body);
      expect(denied.status).toBe(403);
      expect(denied.json.error.code).toBe("FORBIDDEN");
      expect(await countRows()).toBe(0);

      const allowed = await call("post", `/drafts/${draft.id}/results`, body, "admin");
      expect(allowed.status).toBe(200);
      expect(await countRows()).toBe(1);
    });

    it("rejects invalid autodraft payloads", async () => {
      const autodraft = (body: unknown) => call("post", "/drafts/1/autodraft", body);
      expectValidation(
        await autodraft({ strategy: "bogus" }),
        "Choose a valid autodraft strategy",
        ["strategy"]
      );
      for (const plan_id of ["abc", -4, 1.5]) {
        expectValidation(
          await autodraft({ strategy: "PLAN", plan_id }),
          "Choose a valid draft plan",
          ["plan_id"]
        );
      }
    });

    it("accepts the payloads the web client sends", async () => {
      // These pass validation, so they reach the lookup and report a missing draft.
      const unknownDraft = async (path: string, body: unknown) => {
        const res = await call(
          "post",
          path,
          body,
          path.endsWith("/results") ? "admin" : true
        );
        expect(res.status).toBe(404);
        expect(res.json.error.code).toBe("DRAFT_NOT_FOUND");
      };
      await unknownDraft("/drafts/999/picks", { nomination_id: 5, request_id: "abc" });
      await unknownDraft("/drafts/999/picks", { nomination_id: "5", request_id: "abc" });
      await unknownDraft("/drafts/999/autodraft", {
        enabled: false,
        strategy: "RANDOM",
        plan_id: null
      });
      await unknownDraft("/drafts/999/autodraft", {
        enabled: true,
        strategy: "PLAN",
        plan_id: 3
      });
      await unknownDraft("/drafts/999/autodraft", {});
      await unknownDraft("/drafts/999/override-lock", { allow: true });
      await unknownDraft("/drafts/999/results", {
        results: [{ nomination_id: 1, won: true }]
      });
    });
  });

  describe("draft plans", () => {
    it("rejects bad ceremony and plan ids", async () => {
      expectValidation(
        await call("get", "/draft-plans/ceremonies/abc"),
        "That link doesn't look right",
        ["ceremonyId"]
      );
      expectValidation(
        await call("post", "/draft-plans/ceremonies/0", { name: "x" }),
        "That link doesn't look right",
        ["ceremonyId"]
      );
      expectValidation(
        await call("get", "/draft-plans/abc"),
        "That link doesn't look right",
        ["planId"]
      );
      expectValidation(
        await call("put", "/draft-plans/-1/items", { nomination_ids: [] }),
        "That link doesn't look right",
        ["planId"]
      );
    });

    it("rejects invalid plan names", async () => {
      expectValidation(
        await call("post", "/draft-plans/ceremonies/1", {}),
        "Plan name is required",
        ["name"]
      );
      expectValidation(
        await call("post", "/draft-plans/ceremonies/1", { name: "   " }),
        "Plan name is required",
        ["name"]
      );
      expectValidation(
        await call("post", "/draft-plans/ceremonies/1", { name: "n".repeat(81) }),
        "Plan name is too long",
        ["name"]
      );
    });

    it("rejects invalid item orderings", async () => {
      const items = (body: unknown) => call("put", "/draft-plans/1/items", body);
      expectValidation(await items({}), "Nominees must be a list", ["nomination_ids"]);
      expectValidation(
        await items({ nomination_ids: "1,2" }),
        "Nominees must be a list",
        ["nomination_ids"]
      );
      expectValidation(
        await items({ nomination_ids: [1, "x"] }),
        "Some of the selected nominees are not valid",
        ["nomination_ids"]
      );
      expectValidation(
        await items({ nomination_ids: [1, 0] }),
        "Some of the selected nominees are not valid",
        ["nomination_ids"]
      );
      expectValidation(
        await items({ nomination_ids: [1, 2, 1] }),
        "Each nominee can only be listed once",
        ["nomination_ids"]
      );
    });

    it("accepts the web client's numeric id arrays", async () => {
      for (const nomination_ids of [[3, 1, 2], []]) {
        const res = await call("put", "/draft-plans/999/items", { nomination_ids });
        expect(res.status).toBe(404);
        expect(res.json.error.code).toBe("NOT_FOUND");
      }
    });
  });

  describe("ceremonies and content", () => {
    it("rejects bad ceremony ids", async () => {
      expectValidation(
        await call("get", "/ceremonies/abc"),
        "That link doesn't look right",
        ["id"]
      );
      expectValidation(
        await call("get", "/ceremonies/0"),
        "That link doesn't look right",
        ["id"]
      );
    });

    it("rejects the reserved banner key on dynamic content", async () => {
      expectValidation(
        await call("get", "/content/dynamic/banner", undefined, false),
        "Use /content/banners for banner content",
        ["key"]
      );
    });

    it("rejects blank content keys", async () => {
      expectValidation(
        await call("get", "/content/dynamic/%20", undefined, false),
        "Key is required",
        ["key"]
      );
    });

    it("no longer serves static content pages", async () => {
      const res = await call("get", "/content/static/about", undefined, false);
      expect(res.status).toBe(404);
      expect(res.json.error.code).toBe("NOT_FOUND");
    });
  });
});
