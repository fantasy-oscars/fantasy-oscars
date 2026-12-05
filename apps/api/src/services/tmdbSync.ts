import { Pool, PoolClient } from "pg";
import { query, runInTransaction } from "../data/db.js";
import { AppError } from "../errors.js";
import {
  buildTmdbImageUrlFromConfig,
  fetchTmdbMovieDetailsWithCredits,
  fetchTmdbPersonDetails,
  getTmdbImageConfig,
  parseReleaseYear
} from "../lib/tmdb.js";
import type { TmdbImageConfig } from "../lib/tmdb.js";

export type SyncTmdbMovieResult = {
  tmdbMovieId: number;
  filmId: number;
  title: string;
  releaseYear: number | null;
  peopleUpserted: number;
  creditsInserted: number;
};

function storedCredits(
  movie: Awaited<ReturnType<typeof fetchTmdbMovieDetailsWithCredits>>,
  cfg: TmdbImageConfig | null
) {
  return {
    cast: (movie.credits?.cast ?? []).map((credit) => ({
      tmdb_id: credit.id,
      name: credit.name,
      character: credit.character ?? null,
      order: credit.order ?? null,
      credit_id: credit.credit_id ?? null,
      profile_path: credit.profile_path ?? null,
      profile_url: cfg
        ? buildTmdbImageUrlFromConfig(cfg, "profile", credit.profile_path, "w185")
        : null
    })),
    crew: (movie.credits?.crew ?? []).map((credit) => ({
      tmdb_id: credit.id,
      name: credit.name,
      department: credit.department ?? null,
      job: credit.job ?? null,
      credit_id: credit.credit_id ?? null,
      profile_path: credit.profile_path ?? null,
      profile_url: cfg
        ? buildTmdbImageUrlFromConfig(cfg, "profile", credit.profile_path, "w185")
        : null
    }))
  };
}

async function upsertPersonFromCredit(
  client: PoolClient,
  input: {
    tmdbPersonId: number;
    name: string;
    profilePath?: string | null;
    profileUrl?: string | null;
  }
): Promise<number> {
  const res = await query<{ id: string }>(
    client,
    `INSERT INTO person (full_name, tmdb_id, profile_path, profile_url, external_ids, updated_at)
     VALUES ($1, $2::int, $3, $4, jsonb_build_object('tmdb_id', $2::int), now())
     ON CONFLICT (tmdb_id)
     DO UPDATE SET
       full_name = EXCLUDED.full_name,
       profile_path = COALESCE(EXCLUDED.profile_path, person.profile_path),
       profile_url = COALESCE(EXCLUDED.profile_url, person.profile_url),
       external_ids = COALESCE(person.external_ids, '{}'::jsonb) || COALESCE(EXCLUDED.external_ids, '{}'::jsonb),
       updated_at = now()
     RETURNING id`,
    [input.name, input.tmdbPersonId, input.profilePath ?? null, input.profileUrl ?? null]
  );

  return Number(res.rows[0]?.id);
}

async function upsertFilmFromMovie(
  client: PoolClient,
  input: {
    tmdbMovieId: number;
    title: string;
    releaseYear: number | null;
    releaseDate: string | null;
    posterPath?: string | null;
    posterUrl?: string | null;
    credits: ReturnType<typeof storedCredits>;
  }
): Promise<number> {
  const res = await query<{ id: string }>(
    client,
    `INSERT INTO film
       (title, tmdb_id, release_year, tmdb_release_date, poster_path, poster_url,
        tmdb_credits, external_ids, tmdb_last_synced_at, tmdb_last_checked_at,
        tmdb_last_check_error)
     VALUES
       ($1, $2::int, $3, $4, $5, $6, $7::jsonb,
        jsonb_build_object('tmdb_id', $2::int), now(), now(), NULL)
     ON CONFLICT (tmdb_id)
     DO UPDATE SET
       title = EXCLUDED.title,
       release_year = COALESCE(EXCLUDED.release_year, film.release_year),
       tmdb_release_date = COALESCE(EXCLUDED.tmdb_release_date, film.tmdb_release_date),
       poster_path = COALESCE(EXCLUDED.poster_path, film.poster_path),
       poster_url = COALESCE(EXCLUDED.poster_url, film.poster_url),
       tmdb_credits = EXCLUDED.tmdb_credits,
       external_ids = COALESCE(film.external_ids, '{}'::jsonb) || COALESCE(EXCLUDED.external_ids, '{}'::jsonb),
       tmdb_last_synced_at = now(),
       tmdb_last_checked_at = now(),
       tmdb_last_check_error = NULL
     RETURNING id`,
    [
      input.title,
      input.tmdbMovieId,
      input.releaseYear,
      input.releaseDate,
      input.posterPath ?? null,
      input.posterUrl ?? null,
      JSON.stringify(input.credits)
    ]
  );

  return Number(res.rows[0]?.id);
}

async function replaceFilmCredits(
  client: PoolClient,
  filmId: number,
  credits: {
    cast: Array<{
      tmdbPersonId: number;
      name: string;
      profilePath?: string | null;
      profileUrl?: string | null;
      creditId?: string | null;
      character?: string | null;
      order?: number | null;
    }>;
    crew: Array<{
      tmdbPersonId: number;
      name: string;
      profilePath?: string | null;
      profileUrl?: string | null;
      creditId?: string | null;
      department?: string | null;
      job?: string | null;
    }>;
  }
): Promise<{ peopleUpserted: number; creditsInserted: number }> {
  await query(client, "DELETE FROM film_credit WHERE film_id = $1", [filmId]);

  let peopleUpserted = 0;
  let creditsInserted = 0;

  for (const c of credits.cast) {
    const personId = await upsertPersonFromCredit(client, {
      tmdbPersonId: c.tmdbPersonId,
      name: c.name,
      profilePath: c.profilePath ?? null,
      profileUrl: c.profileUrl ?? null
    });
    peopleUpserted += 1;
    await query(
      client,
      `INSERT INTO film_credit
        (film_id, person_id, credit_type, department, job, character, cast_order, tmdb_credit_id)
       VALUES ($1,$2,'CAST',NULL,NULL,$3,$4,$5)`,
      [filmId, personId, c.character ?? null, c.order ?? null, c.creditId ?? null]
    );
    creditsInserted += 1;
  }

  for (const c of credits.crew) {
    const personId = await upsertPersonFromCredit(client, {
      tmdbPersonId: c.tmdbPersonId,
      name: c.name,
      profilePath: c.profilePath ?? null,
      profileUrl: c.profileUrl ?? null
    });
    peopleUpserted += 1;
    await query(
      client,
      `INSERT INTO film_credit
        (film_id, person_id, credit_type, department, job, character, cast_order, tmdb_credit_id)
       VALUES ($1,$2,'CREW',$3,$4,NULL,NULL,$5)`,
      [filmId, personId, c.department ?? null, c.job ?? null, c.creditId ?? null]
    );
    creditsInserted += 1;
  }

  return { peopleUpserted, creditsInserted };
}

type CachedCredit = {
  tmdb_id: number;
  name: string;
  character?: string | null;
  order?: number | null;
  department?: string | null;
  job?: string | null;
  credit_id?: string | null;
  profile_path?: string | null;
  profile_url?: string | null;
};

function isCachedCredit(value: unknown): value is CachedCredit {
  return (
    typeof value === "object" &&
    value !== null &&
    "tmdb_id" in value &&
    typeof value.tmdb_id === "number" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

export async function ensureTmdbMovieCreditsFromCache(
  pool: Pool,
  tmdbMovieId: number
): Promise<number> {
  return runInTransaction(pool, async (client) => {
    const { rows } = await query<{
      id: string;
      tmdb_credits: unknown;
    }>(
      client,
      `SELECT id::text, tmdb_credits
       FROM film
       WHERE tmdb_id = $1
       ORDER BY id ASC
       LIMIT 1`,
      [tmdbMovieId]
    );
    const film = rows[0];
    if (!film) throw new AppError("NOT_FOUND", 404, "Film not found");
    if (typeof film.tmdb_credits !== "object" || film.tmdb_credits === null) {
      throw new AppError("TMDB_UNAVAILABLE", 503, "Film credits are unavailable");
    }

    const stored = film.tmdb_credits as { cast?: unknown; crew?: unknown };
    if (
      !Array.isArray(stored.cast) ||
      !Array.isArray(stored.crew) ||
      !stored.cast.every(isCachedCredit) ||
      !stored.crew.every(isCachedCredit)
    ) {
      throw new AppError("TMDB_UNAVAILABLE", 503, "Film credits are unavailable");
    }

    const cast = stored.cast.map((credit) => ({
      tmdbPersonId: credit.tmdb_id,
      name: credit.name,
      profilePath: credit.profile_path ?? null,
      profileUrl: credit.profile_url ?? null,
      creditId: credit.credit_id ?? null,
      character: credit.character ?? null,
      order: credit.order ?? null
    }));
    const crew = stored.crew.map((credit) => ({
      tmdbPersonId: credit.tmdb_id,
      name: credit.name,
      profilePath: credit.profile_path ?? null,
      profileUrl: credit.profile_url ?? null,
      creditId: credit.credit_id ?? null,
      department: credit.department ?? null,
      job: credit.job ?? null
    }));
    const { rows: existingCredits } = await query<{
      tmdb_id: number;
      credit_type: string;
    }>(
      client,
      `SELECT person.tmdb_id::int, film_credit.credit_type
       FROM film_credit
       JOIN person ON person.id = film_credit.person_id
       WHERE film_credit.film_id = $1`,
      [film.id]
    );
    const creditCounts = (credits: Array<{ tmdbPersonId: number }>, kind: string) => {
      const counts = new Map<string, number>();
      for (const credit of credits) {
        const key = `${kind}:${credit.tmdbPersonId}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return counts;
    };
    const expected = new Map([
      ...creditCounts(cast, "CAST"),
      ...creditCounts(crew, "CREW")
    ]);
    const actual = new Map<string, number>();
    for (const credit of existingCredits) {
      const key = `${credit.credit_type}:${credit.tmdb_id}`;
      actual.set(key, (actual.get(key) ?? 0) + 1);
    }
    const creditsAreCurrent =
      actual.size === expected.size &&
      [...expected].every(([key, count]) => actual.get(key) === count);
    if (!creditsAreCurrent) {
      await replaceFilmCredits(client, Number(film.id), { cast, crew });
    }
    return Number(film.id);
  });
}

export async function syncTmdbMovieById(
  pool: Pool,
  tmdbMovieId: number
): Promise<SyncTmdbMovieResult> {
  const [cfg, movie] = await Promise.all([
    getTmdbImageConfig(),
    fetchTmdbMovieDetailsWithCredits(tmdbMovieId)
  ]);

  return runInTransaction(pool, (client) => persistTmdbMovieData(client, movie, cfg));
}

export async function persistTmdbMovieData(
  client: PoolClient,
  movie: Awaited<ReturnType<typeof fetchTmdbMovieDetailsWithCredits>>,
  cfg: TmdbImageConfig | null
): Promise<SyncTmdbMovieResult> {
  const releaseYear = parseReleaseYear(movie.release_date ?? null);
  const posterUrl = cfg
    ? buildTmdbImageUrlFromConfig(cfg, "poster", movie.poster_path ?? null, "w500")
    : null;
  const credits = storedCredits(movie, cfg);
  const cast = (movie.credits?.cast ?? []).map((credit) => ({
    tmdbPersonId: credit.id,
    name: credit.name,
    profilePath: credit.profile_path ?? null,
    profileUrl: cfg
      ? buildTmdbImageUrlFromConfig(cfg, "profile", credit.profile_path, "w185")
      : null,
    creditId: credit.credit_id ?? null,
    character: credit.character ?? null,
    order: credit.order ?? null
  }));
  const crew = (movie.credits?.crew ?? []).map((credit) => ({
    tmdbPersonId: credit.id,
    name: credit.name,
    profilePath: credit.profile_path ?? null,
    profileUrl: cfg
      ? buildTmdbImageUrlFromConfig(cfg, "profile", credit.profile_path, "w185")
      : null,
    creditId: credit.credit_id ?? null,
    department: credit.department ?? null,
    job: credit.job ?? null
  }));
  const filmId = await upsertFilmFromMovie(client, {
    tmdbMovieId: movie.id,
    title: movie.title,
    releaseYear,
    releaseDate: movie.release_date ?? null,
    posterPath: movie.poster_path ?? null,
    posterUrl,
    credits
  });
  const { peopleUpserted, creditsInserted } = await replaceFilmCredits(client, filmId, {
    cast,
    crew
  });

  return {
    tmdbMovieId: movie.id,
    filmId,
    title: movie.title,
    releaseYear,
    peopleUpserted,
    creditsInserted
  };
}

export async function syncTmdbPersonById(
  pool: Pool,
  tmdbPersonId: number
): Promise<number> {
  const cfg = await getTmdbImageConfig();
  return runInTransaction(pool, async (client) => {
    const person = await fetchTmdbPersonDetails(tmdbPersonId);
    const profileUrl = buildTmdbImageUrlFromConfig(
      cfg,
      "profile",
      person.profile_path ?? null,
      "w185"
    );
    const res = await query<{ id: string }>(
      client,
      `INSERT INTO person (full_name, tmdb_id, profile_path, profile_url, external_ids, updated_at)
       VALUES ($1, $2::int, $3, $4, jsonb_build_object('tmdb_id', $2::int), now())
       ON CONFLICT (tmdb_id)
       DO UPDATE SET
         full_name = EXCLUDED.full_name,
         profile_path = COALESCE(EXCLUDED.profile_path, person.profile_path),
         profile_url = COALESCE(EXCLUDED.profile_url, person.profile_url),
         external_ids = COALESCE(person.external_ids, '{}'::jsonb) || COALESCE(EXCLUDED.external_ids, '{}'::jsonb),
         updated_at = now()
       RETURNING id`,
      [person.name, person.id, person.profile_path ?? null, profileUrl]
    );
    return Number(res.rows[0]?.id);
  });
}
