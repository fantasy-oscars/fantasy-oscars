import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DbClient } from "../../../src/data/db.js";
import { registerAdminFilmsTmdbSearchRoute } from "../../../src/routes/admin/filmsReadTmdbSearch.js";
import { resetAllRateLimiters } from "../../../src/utils/rateLimiter.js";
import { resetAllCaches } from "../../../src/utils/ttlCache.js";

const tmdbMocks = vi.hoisted(() => ({
  buildTmdbImageUrlFromConfig: vi.fn(() => null),
  fetchTmdbMovieDetailsWithCredits: vi.fn(),
  getTmdbImageConfig: vi.fn(async () => ({})),
  parseReleaseYear: vi.fn(() => 2024),
  searchTmdbMovies: vi.fn(async () => [
    {
      id: 44,
      title: "A Local Film",
      original_title: "A Local Film",
      release_date: "2024-02-01",
      poster_path: null,
      overview: "A film."
    }
  ])
}));

vi.mock("../../../src/lib/tmdb.js", () => tmdbMocks);

function appWith(client: DbClient) {
  const app = express();
  const router = express.Router();
  registerAdminFilmsTmdbSearchRoute({ router, client });
  app.use("/admin", router);
  return app;
}

describe("GET /admin/films/tmdb-search", () => {
  beforeEach(() => {
    resetAllRateLimiters();
    resetAllCaches();
    vi.clearAllMocks();
  });

  it("uses saved credits for linked directors without fetching details per search result", async () => {
    const query = vi.fn(async () => ({
      rows: [
        {
          film_id: 8,
          film_title: "A Local Film",
          tmdb_id: 44,
          tmdb_credits: {
            crew: [{ job: "Director", name: "Saved Director" }]
          }
        }
      ]
    }));
    const res = await request(appWith({ query } as unknown as DbClient)).get(
      "/admin/films/tmdb-search?q=local"
    );

    expect(res.status).toBe(200);
    expect(res.body.results[0]).toMatchObject({
      tmdb_id: 44,
      director: "Saved Director",
      linked_film_id: 8
    });
    expect(tmdbMocks.searchTmdbMovies).toHaveBeenCalledTimes(1);
    expect(tmdbMocks.fetchTmdbMovieDetailsWithCredits).not.toHaveBeenCalled();
  });

  it("shares cached search results between concurrent equivalent queries", async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    const app = appWith({ query } as unknown as DbClient);

    const responses = await Promise.all([
      request(app).get("/admin/films/tmdb-search?q=local%20film"),
      request(app).get("/admin/films/tmdb-search?q=LOCAL%20FILM")
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(tmdbMocks.searchTmdbMovies).toHaveBeenCalledTimes(1);
  });

  it("does not count cache hits against the upstream search limit", async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    const app = appWith({ query } as unknown as DbClient);

    const cachedResponses = await Promise.all(
      Array.from({ length: 121 }, () =>
        request(app).get("/admin/films/tmdb-search?q=local%20film")
      )
    );
    const uncachedResponse = await request(app).get(
      "/admin/films/tmdb-search?q=another%20film"
    );

    expect(cachedResponses.every((response) => response.status === 200)).toBe(true);
    expect(uncachedResponse.status).toBe(200);
    expect(tmdbMocks.searchTmdbMovies).toHaveBeenCalledTimes(2);
  });
});
