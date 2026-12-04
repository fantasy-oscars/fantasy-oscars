import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useFilmCredits } from "@/features/admin/screens/ceremonies/nominees/useFilmCredits";

describe("useFilmCredits", () => {
  it("drops the previous film's credits as soon as the film changes", async () => {
    const getFilmCredits = vi.fn((tmdbId: number) =>
      tmdbId === 100
        ? Promise.resolve({ cast: [{ name: "Cast From X" }] })
        : new Promise<unknown>(() => {})
    );
    const { result, rerender } = renderHook(
      (p: { filmId: number }) =>
        useFilmCredits({
          filmId: p.filmId,
          filmTmdbId: p.filmId * 10,
          getFilmCredits
        }),
      { initialProps: { filmId: 10 } }
    );
    await waitFor(() => expect(result.current.filmCredits?.cast).toHaveLength(1));
    expect(getFilmCredits).toHaveBeenCalledWith(100);

    rerender({ filmId: 20 });
    expect(result.current.filmCredits).toBeNull();
  });

  it("explains that a film needs a TMDB link to load credited roles", () => {
    const getFilmCredits = vi.fn();
    const { result } = renderHook(() =>
      useFilmCredits({
        filmId: 10,
        filmTmdbId: null,
        getFilmCredits
      })
    );

    expect(result.current.filmCredits).toBeNull();
    expect(result.current.filmCreditsError).toBe(
      "Link this film to TMDB to load its credited roles."
    );
    expect(getFilmCredits).not.toHaveBeenCalled();
  });
});
