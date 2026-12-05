ALTER TABLE public.film
  ADD COLUMN tmdb_release_date text,
  ADD COLUMN tmdb_last_checked_at timestamp with time zone,
  ADD COLUMN tmdb_last_check_error text;

UPDATE public.film
SET tmdb_last_checked_at = tmdb_last_synced_at,
    tmdb_last_check_error = NULL
WHERE tmdb_last_synced_at IS NOT NULL;
