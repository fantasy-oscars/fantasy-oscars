import type { Pool, PoolClient } from "pg";
import { AppError } from "../errors.js";
import {
  fetchTmdbMovieChanges,
  fetchTmdbMovieDetailsWithCredits,
  getTmdbImageConfig
} from "../lib/tmdb.js";
import { log } from "../logger.js";
import { query, runInTransaction, type DbClient } from "../data/db.js";
import { persistTmdbMovieData } from "./tmdbSync.js";

const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const CHANGE_HISTORY_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

type StoredCredit = {
  tmdb_id: number;
  name: string;
  character?: string | null;
  order?: number | null;
  department?: string | null;
  job?: string | null;
  profile_path?: string | null;
  profile_url?: string | null;
};

type StoredCredits = {
  cast: StoredCredit[];
  crew: StoredCredit[];
};

type FilmCacheRow = {
  id: number;
  tmdb_id: number;
  title: string;
  release_year: number | null;
  tmdb_release_date: string | null;
  poster_url: string | null;
  tmdb_credits: unknown | null;
  tmdb_last_synced_at: Date | string | null;
  tmdb_last_checked_at: Date | string | null;
  tmdb_last_check_error: string | null;
};

export type TmdbFilmCredits = {
  film: {
    tmdb_id: number;
    title: string;
    release_date: string | null;
    release_year: number | null;
    poster_url: string | null;
  };
  cast: Array<{
    tmdb_id: number;
    name: string;
    character: string | null;
    order: number | null;
    profile_url: string | null;
  }>;
  crew: Array<{
    tmdb_id: number;
    name: string;
    department: string | null;
    job: string | null;
    profile_url: string | null;
  }>;
  stale: boolean;
  refresh_error: string | null;
};

function parseStoredCredits(value: unknown): StoredCredits | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as { cast?: unknown; crew?: unknown };
  if (!Array.isArray(record.cast) || !Array.isArray(record.crew)) return null;

  const isCredit = (credit: unknown): credit is StoredCredit =>
    typeof credit === "object" &&
    credit !== null &&
    "tmdb_id" in credit &&
    typeof credit.tmdb_id === "number" &&
    "name" in credit &&
    typeof credit.name === "string";

  if (!record.cast.every(isCredit) || !record.crew.every(isCredit)) return null;
  return {
    cast: record.cast,
    crew: record.crew
  };
}

function asDate(value: Date | string | null): Date | null {
  if (value === null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function hasChangesAfter(
  changes: Awaited<ReturnType<typeof fetchTmdbMovieChanges>>,
  since: Date
): boolean {
  return (changes.changes ?? []).some(
    (change) =>
      !Array.isArray(change.items) ||
      change.items.some((item) => {
        if (!item.time) return true;
        const changedAt = Date.parse(item.time);
        return Number.isNaN(changedAt) || changedAt > since.getTime();
      })
  );
}

function refreshErrorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  return "Could not refresh film data from TMDB";
}

function isPool(db: DbClient): db is Pool {
  return "connect" in db && typeof db.connect === "function";
}

async function getFilmRow(
  client: DbClient,
  tmdbId: number
): Promise<FilmCacheRow | null> {
  const { rows } = await query<FilmCacheRow>(
    client,
    `SELECT id::int, tmdb_id::int, title, release_year::int, tmdb_release_date,
            poster_url,
            tmdb_credits, tmdb_last_synced_at, tmdb_last_checked_at,
            tmdb_last_check_error
     FROM film
     WHERE tmdb_id = $1
     ORDER BY id ASC
     LIMIT 1`,
    [tmdbId]
  );
  return rows[0] ?? null;
}

function toCreditsResponse(
  row: FilmCacheRow,
  credits: StoredCredits,
  stale: boolean,
  refreshError: string | null
): TmdbFilmCredits {
  return {
    film: {
      tmdb_id: row.tmdb_id,
      title: row.title,
      release_date: row.tmdb_release_date,
      release_year: row.release_year ?? null,
      poster_url: row.poster_url ?? null
    },
    cast: credits.cast.map((credit) => ({
      tmdb_id: credit.tmdb_id,
      name: credit.name,
      character: credit.character ?? null,
      order: credit.order ?? null,
      profile_url: credit.profile_url ?? null
    })),
    crew: credits.crew.map((credit) => ({
      tmdb_id: credit.tmdb_id,
      name: credit.name,
      department: credit.department ?? null,
      job: credit.job ?? null,
      profile_url: credit.profile_url ?? null
    })),
    stale,
    refresh_error: refreshError
  };
}

async function withFilmLock<T>(
  db: DbClient,
  tmdbId: number,
  operation: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (isPool(db)) {
    return runInTransaction(db, async (client) => {
      await query(client, "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        `tmdb-film:${tmdbId}`
      ]);
      return operation(client);
    });
  }

  const client = db;
  await query(client, "SELECT pg_advisory_lock(hashtextextended($1, 0))", [
    `tmdb-film:${tmdbId}`
  ]);
  try {
    return await operation(client);
  } finally {
    await query(client, "SELECT pg_advisory_unlock(hashtextextended($1, 0))", [
      `tmdb-film:${tmdbId}`
    ]);
  }
}

async function readOrRefreshFilmCredits(
  db: DbClient,
  tmdbId: number
): Promise<TmdbFilmCredits> {
  return withFilmLock(db, tmdbId, async (client) => {
    let row = await getFilmRow(client, tmdbId);
    const credits = parseStoredCredits(row?.tmdb_credits);
    const now = new Date();
    const lastAttempt = asDate(row?.tmdb_last_checked_at ?? null);
    const lastSync = asDate(row?.tmdb_last_synced_at ?? null);

    if (row && lastAttempt && now.getTime() - lastAttempt.getTime() < CHECK_INTERVAL_MS) {
      if (credits) {
        return toCreditsResponse(
          row,
          credits,
          Boolean(row.tmdb_last_check_error),
          row.tmdb_last_check_error
        );
      }
      if (row.tmdb_last_check_error) {
        throw new AppError("TMDB_UNAVAILABLE", 503, row.tmdb_last_check_error);
      }
    }

    let refreshRequired = !row || !credits || !lastSync;
    if (row && credits && lastSync) {
      if (now.getTime() - lastSync.getTime() > CHANGE_HISTORY_MAX_AGE_MS) {
        refreshRequired = true;
      } else {
        try {
          const changes = await fetchTmdbMovieChanges(
            tmdbId,
            toDateString(lastSync),
            toDateString(now)
          );
          refreshRequired = hasChangesAfter(changes, lastSync);
        } catch (error) {
          const message = refreshErrorMessage(error);
          await query(
            client,
            `UPDATE film
             SET tmdb_last_checked_at = now(), tmdb_last_check_error = $2
             WHERE id = $1`,
            [row.id, message]
          );
          log({
            level: "info",
            msg: "tmdb_change_check_failed_using_cached_credits",
            tmdb_id: tmdbId,
            error: message
          });
          return toCreditsResponse(row, credits, true, message);
        }
      }
    }

    if (!refreshRequired && row && credits) {
      await query(
        client,
        `UPDATE film
         SET tmdb_last_checked_at = now(), tmdb_last_check_error = NULL
         WHERE id = $1`,
        [row.id]
      );
      return toCreditsResponse(row, credits, false, null);
    }

    try {
      const movie = await fetchTmdbMovieDetailsWithCredits(tmdbId);
      let imageConfig: Awaited<ReturnType<typeof getTmdbImageConfig>> | null = null;
      try {
        imageConfig = await getTmdbImageConfig();
      } catch (error) {
        log({
          level: "info",
          msg: "tmdb_image_config_unavailable_credits_stored_without_images",
          tmdb_id: tmdbId,
          error: refreshErrorMessage(error)
        });
      }
      await persistTmdbMovieData(client, movie, imageConfig);
      row = await getFilmRow(client, tmdbId);
      const refreshedCredits = parseStoredCredits(row?.tmdb_credits);
      if (!row || !refreshedCredits) {
        throw new AppError("INTERNAL_ERROR", 500, "Failed to store refreshed film data");
      }
      return toCreditsResponse(row, refreshedCredits, false, null);
    } catch (error) {
      if (!row || !credits) throw error;
      const message = refreshErrorMessage(error);
      await query(
        client,
        `UPDATE film
         SET tmdb_last_checked_at = now(), tmdb_last_check_error = $2
         WHERE id = $1`,
        [row.id, message]
      );
      log({
        level: "info",
        msg: "tmdb_refresh_failed_using_cached_credits",
        tmdb_id: tmdbId,
        error: message
      });
      return toCreditsResponse(row, credits, true, message);
    }
  });
}

export async function getTmdbFilmCredits(
  db: DbClient,
  tmdbId: number
): Promise<TmdbFilmCredits> {
  return readOrRefreshFilmCredits(db, tmdbId);
}

export async function getAdminFilmCredits(
  db: DbClient,
  filmId: number
): Promise<{ credits: unknown | null; stale: boolean; refresh_error: string | null }> {
  const { rows } = await query<{
    tmdb_id: number | null;
    tmdb_credits: unknown | null;
  }>(db, `SELECT tmdb_id::int, tmdb_credits FROM film WHERE id = $1`, [filmId]);
  const film = rows[0];
  if (!film) return { credits: null, stale: false, refresh_error: null };
  if (!film.tmdb_id) {
    return { credits: film.tmdb_credits, stale: false, refresh_error: null };
  }
  const result = await getTmdbFilmCredits(db, Number(film.tmdb_id));
  const { rows: refreshedRows } = await query<{ tmdb_credits: unknown | null }>(
    db,
    `SELECT tmdb_credits FROM film WHERE id = $1`,
    [filmId]
  );
  return {
    credits: refreshedRows[0]?.tmdb_credits ?? null,
    stale: result.stale,
    refresh_error: result.refresh_error
  };
}
