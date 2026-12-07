import { useCallback, useEffect, useState } from "react";

type CreditPerson = {
  tmdb_id?: number;
  id?: number;
  name?: string;
  character?: string | null;
  job?: string | null;
  department?: string | null;
  profile_path?: string | null;
  credit_id?: string | null;
};

export type FilmCredits = { cast?: CreditPerson[]; crew?: CreditPerson[] };

function coerceFilmCredits(creditsUnknown: unknown): FilmCredits | null {
  if (!creditsUnknown || typeof creditsUnknown !== "object") return null;
  const creditsObj = creditsUnknown as { cast?: unknown; crew?: unknown };
  const cast = Array.isArray(creditsObj.cast)
    ? (creditsObj.cast as CreditPerson[])
    : undefined;
  const crew = Array.isArray(creditsObj.crew)
    ? (creditsObj.crew as CreditPerson[])
    : undefined;
  return { cast, crew };
}

export function useFilmCredits(args: {
  filmId: number | null;
  filmTmdbId: number | null;
  /** Loads the film's stored credits (refreshed from TMDB when due) by film id. */
  getFilmCredits: (filmId: number) => Promise<unknown | null>;
}) {
  const { filmId, filmTmdbId, getFilmCredits } = args;
  // Credits are tagged with the film they were fetched for so a different film never
  // sees the previous film's cast and crew while its own fetch is in flight.
  const [loaded, setLoaded] = useState<{
    filmId: number | null;
    credits: FilmCredits | null;
    error: string | null;
  }>({ filmId: null, credits: null, error: null });
  const filmCredits = loaded.filmId === filmId ? loaded.credits : null;
  const filmCreditsError = loaded.filmId === filmId ? loaded.error : null;
  const setFilmCredits = useCallback(
    (credits: FilmCredits | null) => setLoaded({ filmId, credits, error: null }),
    [filmId]
  );

  useEffect(() => {
    if (!filmId) {
      setLoaded({ filmId, credits: null, error: null });
      return;
    }
    if (!filmTmdbId) {
      setLoaded({
        filmId,
        credits: null,
        error: "Link this film to TMDB to load its credited roles."
      });
      return;
    }

    let cancelled = false;
    setLoaded({ filmId, credits: null, error: null });
    void (async () => {
      try {
        const creditsUnknown = await getFilmCredits(filmId);
        if (cancelled) return;
        setLoaded({
          filmId,
          credits: coerceFilmCredits(creditsUnknown),
          error: null
        });
      } catch (error) {
        if (cancelled) return;
        setLoaded({
          filmId,
          credits: null,
          error: error instanceof Error ? error.message : "Failed to load film credits."
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [filmId, filmTmdbId, getFilmCredits]);

  return { filmCredits, filmCreditsError, setFilmCredits };
}
