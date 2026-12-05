import { useCallback, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { fetchJson } from "../../../lib/api";
import { formatFilmTitleWithYear, parseFilmTitleWithYear } from "../../../lib/films";
import type { ApiResult } from "../../../lib/types";
import {
  buildCreditByPersonId,
  buildCreditOptions,
  type CreditOption,
  type FilmCredits
} from "../../../decisions/admin/nomineeCredits";
import { buildSelectedCredits } from "../../../decisions/admin/nomineeLists";
import type { CandidateFilm } from "./types";

/** Film + contributor selection state for the manual "add nominee" form. */
export function useNomineeFilmEntry(args: {
  films: CandidateFilm[];
  setFilms: Dispatch<SetStateAction<CandidateFilm[]>>;
  setManualLoading: (loading: boolean) => void;
  setManualState: (state: ApiResult | null) => void;
}) {
  const { films, setFilms, setManualLoading, setManualState } = args;

  const [filmInput, setFilmInput] = useState("");
  const [selectedFilmId, setSelectedFilmId] = useState<number | null>(null);
  const [filmTitleFallback, setFilmTitleFallback] = useState("");

  const [creditsLoading, setCreditsLoading] = useState(false);
  const [creditsState, setCreditsState] = useState<ApiResult | null>(null);
  const [credits, setCredits] = useState<FilmCredits | null>(null);
  const [selectedContributors, setSelectedContributors] = useState<
    Array<{ key: string; name: string; tmdb_id: number | null }>
  >([]);
  const [pendingContributorInput, setPendingContributorInput] = useState<string>("");
  const [creditQuery, setCreditQuery] = useState("");
  const creditsRequestSequence = useRef(0);

  const creditByPersonId = useMemo(() => {
    return buildCreditByPersonId(credits);
  }, [credits]);

  const creditOptions = useMemo<CreditOption[]>(() => {
    return buildCreditOptions(creditByPersonId);
  }, [creditByPersonId]);

  const selectedCredits = useMemo(() => {
    return buildSelectedCredits(selectedContributors);
  }, [selectedContributors]);

  /** Clears the film, credits and contributor selection (not the song title or category). */
  const resetFilmEntry = useCallback(() => {
    creditsRequestSequence.current += 1;
    setFilmInput("");
    setSelectedFilmId(null);
    setFilmTitleFallback("");
    setCreditsLoading(false);
    setCredits(null);
    setCreditsState(null);
    setSelectedContributors([]);
    setPendingContributorInput("");
    setCreditQuery("");
  }, []);

  const loadFilmCredits = useCallback(async (tmdbId: number) => {
    const requestSequence = ++creditsRequestSequence.current;
    setCreditsLoading(true);
    const res = await fetchJson<{
      cast: FilmCredits["cast"];
      crew: FilmCredits["crew"];
    }>(`/contenders/films/${tmdbId}/credits`, { method: "GET" });
    if (requestSequence !== creditsRequestSequence.current) return false;
    setCreditsLoading(false);
    if (!res.ok) {
      setCredits(null);
      setCreditsState({
        ok: false,
        message: res.error ?? "Failed to load credits from TMDB"
      });
      return false;
    }
    const loadedCredits = res.data
      ? { cast: res.data.cast ?? [], crew: res.data.crew ?? [] }
      : null;
    setCredits(loadedCredits);
    const hasCredits = Boolean(
      loadedCredits?.cast?.length || loadedCredits?.crew?.length
    );
    setCreditsState({
      ok: true,
      message: hasCredits
        ? "Credits loaded from TMDB"
        : "TMDB lists no credits for this film yet"
    });
    return true;
  }, []);

  const selectResolvedFilm = useCallback(
    async (film: CandidateFilm) => {
      const id = Number(film.id);
      setSelectedFilmId(id);
      setFilmTitleFallback("");
      if (Number.isInteger(film.tmdb_id) && Number(film.tmdb_id) > 0) {
        if (await loadFilmCredits(Number(film.tmdb_id))) {
          setPendingContributorInput("");
          setCreditQuery("");
        }
      } else {
        creditsRequestSequence.current += 1;
        setCreditsLoading(false);
        setCredits(null);
        setCreditsState({
          ok: false,
          message: "This film isn't linked to TMDB, so its credits can't be loaded."
        });
        setPendingContributorInput("");
        setCreditQuery("");
      }
    },
    [loadFilmCredits]
  );

  const resolveFilmSelection = useCallback(
    async (value: string) => {
      creditsRequestSequence.current += 1;
      setFilmInput(value);
      setSelectedFilmId(null);
      setFilmTitleFallback("");
      setCreditsLoading(false);
      setCredits(null);
      setCreditsState(null);
      setSelectedContributors([]);
      setPendingContributorInput("");
      setCreditQuery("");

      const trimmed = value.trim();
      if (!/^[0-9]+$/.test(trimmed)) return;
      const id = Number(trimmed);
      if (!Number.isFinite(id) || id <= 0) return;
      const film = films.find((candidate) => candidate.id === id);
      if (film) {
        await selectResolvedFilm(film);
      } else {
        setSelectedFilmId(id);
        setCreditsState({
          ok: false,
          message: "This film isn't linked to TMDB, so its credits can't be loaded."
        });
      }
    },
    [films, selectResolvedFilm]
  );

  const selectFilmFromPicker = useCallback(
    async (film: CandidateFilm) => {
      const id = Number(film.id);
      if (!Number.isFinite(id) || id <= 0) return;
      creditsRequestSequence.current += 1;
      setFilmInput(formatFilmTitleWithYear(film.title, film.release_year ?? null));
      setSelectedFilmId(id);
      setFilmTitleFallback("");
      setCreditsLoading(false);
      setCredits(null);
      setCreditsState(null);
      setSelectedContributors([]);
      setPendingContributorInput("");
      setCreditQuery("");

      if (Number.isInteger(film.tmdb_id) && Number(film.tmdb_id) > 0) {
        await loadFilmCredits(Number(film.tmdb_id));
      } else {
        setCreditsState({
          ok: false,
          message: "This film isn't linked to TMDB, so its credits can't be loaded."
        });
      }
    },
    [loadFilmCredits]
  );

  const createUnlinkedFilmFromInput = useCallback((input: string) => {
    creditsRequestSequence.current += 1;
    const parsed = parseFilmTitleWithYear(input.trim());
    if (!parsed.title) return;
    setFilmInput(parsed.title);
    setSelectedFilmId(null);
    setFilmTitleFallback(parsed.title);
    setCreditsLoading(false);
    setCredits(null);
    setCreditsState({
      ok: true,
      message: "Will create a new unlinked film with this title on save."
    });
    setSelectedContributors([]);
    setPendingContributorInput("");
    setCreditQuery("");
  }, []);

  const selectTmdbFilmCandidate = useCallback(
    async (candidate: {
      tmdb_id: number;
      title: string;
      release_year: number | null;
    }) => {
      creditsRequestSequence.current += 1;
      setFilmInput(formatFilmTitleWithYear(candidate.title, candidate.release_year));
      setSelectedFilmId(null);
      setFilmTitleFallback("");
      setCreditsLoading(false);
      setCredits(null);
      setCreditsState(null);
      setSelectedContributors([]);
      setPendingContributorInput("");
      setCreditQuery("");
      setManualLoading(true);
      setManualState(null);

      const importRes = await fetchJson<{
        ok: true;
        upserted?: number;
        hydrated?: number;
      }>("/admin/films/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          films: [
            {
              title: candidate.title,
              tmdb_id: candidate.tmdb_id,
              year: candidate.release_year
            }
          ]
        })
      });
      if (!importRes.ok) {
        setManualLoading(false);
        setManualState({
          ok: false,
          message: importRes.error ?? "Could not create film from TMDB"
        });
        return;
      }

      const byTmdbRes = await fetchJson<{
        film: { id: number; title: string; tmdb_id: number };
      }>(`/admin/films/by-tmdb/${candidate.tmdb_id}`, { method: "GET" });
      if (!byTmdbRes.ok || !byTmdbRes.data?.film?.id) {
        setManualLoading(false);
        setManualState({
          ok: false,
          message: byTmdbRes.error ?? "Could not load created film"
        });
        return;
      }

      const created = byTmdbRes.data.film;
      const filmId = Number(created.id);
      setFilms((prev) => {
        const byId = new Map<number, CandidateFilm>();
        for (const f of prev) byId.set(f.id, f);
        byId.set(filmId, {
          id: filmId,
          title: created.title,
          tmdb_id: created.tmdb_id,
          release_year: candidate.release_year
        });
        return Array.from(byId.values());
      });
      setSelectedFilmId(filmId);
      setFilmInput(formatFilmTitleWithYear(created.title, candidate.release_year));

      await loadFilmCredits(candidate.tmdb_id);
      setManualLoading(false);
    },
    [loadFilmCredits, setFilms, setManualLoading, setManualState]
  );

  return {
    filmInput,
    setFilmInput,
    selectedFilmId,
    setSelectedFilmId,
    filmTitleFallback,
    setFilmTitleFallback,
    creditsLoading,
    creditsState,
    credits,
    selectedContributors,
    setSelectedContributors,
    pendingContributorInput,
    setPendingContributorInput,
    creditQuery,
    setCreditQuery,
    creditOptions,
    selectedCredits,
    resetFilmEntry,
    resolveFilmSelection,
    selectFilmFromPicker,
    createUnlinkedFilmFromInput,
    selectTmdbFilmCandidate
  };
}
