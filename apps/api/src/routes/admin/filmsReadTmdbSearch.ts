import type express from "express";
import type { Router } from "express";
import type { AuthedRequest } from "../../auth/middleware.js";
import { query, type DbClient } from "../../data/db.js";
import {
  buildTmdbImageUrlFromConfig,
  getTmdbImageConfig,
  parseReleaseYear,
  searchTmdbMovies
} from "../../lib/tmdb.js";
import { adminSearchQuery } from "@fantasy-oscars/shared/schemas";
import { parseQuery } from "../../utils/validate.js";
import { TtlCache, registerCache } from "../../utils/ttlCache.js";
import { assertAdminTmdbSearchAllowed } from "./tmdbSearchRateLimit.js";

const tmdbMovieSearchCache = registerCache(
  new TtlCache<Awaited<ReturnType<typeof searchTmdbMovies>>>({
    ttlMs: 60 * 60 * 1000,
    maxEntries: 2000
  })
);

function directorFromStoredCredits(credits: unknown): string | null {
  if (
    typeof credits !== "object" ||
    credits === null ||
    !("crew" in credits) ||
    !Array.isArray(credits.crew)
  ) {
    return null;
  }
  const director = credits.crew.find(
    (credit): credit is { job: string; name: string } =>
      typeof credit === "object" &&
      credit !== null &&
      "job" in credit &&
      credit.job === "Director" &&
      "name" in credit &&
      typeof credit.name === "string"
  );
  return director?.name ?? null;
}

export function registerAdminFilmsTmdbSearchRoute(args: {
  router: Router;
  client: DbClient;
}): void {
  const { router, client } = args;

  router.get(
    "/films/tmdb-search",
    async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      try {
        const { q } = parseQuery(adminSearchQuery, req.query);
        if (!q || q.length < 2) return res.status(200).json({ results: [] });

        const searchKey = q.trim().toLowerCase().replace(/\s+/g, " ");
        const tmdbResults = (
          await tmdbMovieSearchCache.getOrLoad(searchKey, () => {
            assertAdminTmdbSearchAllowed(req);
            return searchTmdbMovies(q);
          })
        ).slice(0, 12);
        const tmdbIds = tmdbResults
          .map((r) => Number(r.id))
          .filter((id) => Number.isInteger(id) && id > 0);
        const linkedByTmdbId = new Map<
          number,
          { film_id: number; film_title: string; director: string | null }
        >();
        if (tmdbIds.length > 0) {
          const { rows } = await query<{
            film_id: number;
            film_title: string;
            tmdb_id: number;
            tmdb_credits: unknown;
          }>(
            client,
            `SELECT id::int AS film_id, title AS film_title, tmdb_id::int,
                    tmdb_credits
             FROM film
             WHERE tmdb_id = ANY($1::int[])
             ORDER BY id ASC`,
            [tmdbIds]
          );
          for (const row of rows) {
            linkedByTmdbId.set(Number(row.tmdb_id), {
              film_id: Number(row.film_id),
              film_title: row.film_title,
              director: directorFromStoredCredits(row.tmdb_credits)
            });
          }
        }

        const cfg = await getTmdbImageConfig();

        const results = tmdbResults.map((movie) => {
          const tmdbId = Number(movie.id);
          const linked = linkedByTmdbId.get(tmdbId) ?? null;
          return {
            tmdb_id: tmdbId,
            title: movie.title,
            original_title: movie.original_title ?? null,
            release_year: parseReleaseYear(movie.release_date ?? null),
            poster_url: buildTmdbImageUrlFromConfig(
              cfg,
              "poster",
              movie.poster_path ?? null,
              "w500"
            ),
            director: linked?.director ?? null,
            overview: movie.overview ?? null,
            linked_film_id: linked?.film_id ?? null,
            linked_film_title: linked?.film_title ?? null
          };
        });

        return res.status(200).json({ results });
      } catch (err) {
        next(err);
      }
    }
  );
}
