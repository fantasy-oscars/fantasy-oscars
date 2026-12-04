import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@ui";
import { useNomineeFilmEntry } from "@/orchestration/admin/ceremonyNominees/useNomineeFilmEntry";
import type { CandidateFilm } from "@/orchestration/admin/ceremonyNominees/types";
import { FilmCombobox } from "@/features/admin/ui/ceremonies/nominees/FilmCombobox";
import { PeopleCombobox } from "@/features/admin/ui/ceremonies/nominees/PeopleCombobox";

const fetchMock = vi.fn();

function FilmSearchHarness() {
  const [value, setValue] = useState("");
  return (
    <FilmCombobox
      label="Film"
      value={value}
      onChange={setValue}
      onCreateUnlinked={() => {}}
      onSelectTmdbCandidate={() => {}}
      films={[]}
    />
  );
}

function NomineeWorkflowHarness() {
  const film: CandidateFilm = {
    id: 8,
    title: "The Godfather",
    release_year: 1972,
    tmdb_id: 238
  };
  const [films, setFilms] = useState([film]);
  const entry = useNomineeFilmEntry({
    films,
    setFilms,
    setManualLoading: () => {},
    setManualState: () => {}
  });

  return (
    <>
      <FilmCombobox
        label="Film"
        value={entry.filmInput}
        onChange={(value) => void entry.resolveFilmSelection(value)}
        onCreateUnlinked={entry.createUnlinkedFilmFromInput}
        onSelectTmdbCandidate={(candidate) =>
          void entry.selectTmdbFilmCandidate(candidate)
        }
        onSelectFilm={(selected) => void entry.selectFilmFromPicker(selected)}
        films={films}
      />
      <PeopleCombobox
        label="Contributor"
        value={entry.pendingContributorInput}
        onChange={entry.setPendingContributorInput}
        localOptions={entry.creditOptions.map((option) => ({
          key: `tmdb:${option.tmdb_id}`,
          name: option.name,
          tmdb_id: option.tmdb_id,
          label: option.label
        }))}
        onSelectContributor={() => {}}
      />
    </>
  );
}

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("useNomineeFilmEntry", () => {
  it("populates the contributor picker after selecting a linked TMDB film", async () => {
    fetchMock.mockImplementation((input: string) => {
      if (input.includes("/admin/films/tmdb-search")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              results: [
                {
                  tmdb_id: 238,
                  title: "The Godfather",
                  original_title: "The Godfather",
                  release_year: 1972,
                  poster_url: null,
                  director: "Francis Ford Coppola",
                  linked_film_id: 8,
                  linked_film_title: "The Godfather"
                }
              ]
            })
        });
      }
      if (input.endsWith("/contenders/films/238/credits")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              film: { tmdb_id: 238, title: "The Godfather" },
              cast: [
                {
                  tmdb_id: 1158,
                  name: "Al Pacino",
                  character: "Michael Corleone",
                  order: 1,
                  profile_url: null
                }
              ],
              crew: []
            })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({})
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(
      <MantineProvider>
        <NomineeWorkflowHarness />
      </MantineProvider>
    );

    await user.type(screen.getByRole("textbox", { name: "Film" }), "godfather");
    await user.click(
      await screen.findByRole("option", { name: /The Godfather/, hidden: true })
    );
    await user.click(screen.getByRole("textbox", { name: "Contributor" }));

    expect(
      await screen.findByRole("option", { name: /Al Pacino/, hidden: true })
    ).toBeInTheDocument();
  });

  it("searches the API for films by default", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          results: [
            {
              tmdb_id: 238,
              title: "The Godfather",
              original_title: "The Godfather",
              release_year: 1972,
              poster_url: null,
              director: "Francis Ford Coppola",
              linked_film_id: null,
              linked_film_title: null
            }
          ]
        })
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(
      <MantineProvider>
        <FilmSearchHarness />
      </MantineProvider>
    );

    await user.type(screen.getByRole("textbox", { name: "Film" }), "godfather");

    expect(
      await screen.findByRole("option", { name: /The Godfather/, hidden: true })
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/films/tmdb-search?q=godfather"),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("shows TMDB search failures instead of reporting no matches", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      json: () =>
        Promise.resolve({
          error: {
            code: "TMDB_UNAVAILABLE",
            message: "TMDB is temporarily unavailable"
          }
        })
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(
      <MantineProvider>
        <FilmSearchHarness />
      </MantineProvider>
    );

    await user.type(screen.getByRole("textbox", { name: "Film" }), "godfather");

    expect(
      await screen.findByText("Something went wrong on our side. Please try again.")
    ).toBeInTheDocument();
    expect(screen.queryByText("No TMDB matches")).not.toBeInTheDocument();
  });

  it("loads contributor options from the API for a selected TMDB-linked film", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          film: { tmdb_id: 238, title: "The Godfather" },
          cast: [
            {
              tmdb_id: 1158,
              name: "Al Pacino",
              character: "Michael Corleone",
              order: 1,
              profile_url: null
            }
          ],
          crew: [
            {
              tmdb_id: 1776,
              name: "Francis Ford Coppola",
              department: "Directing",
              job: "Director",
              profile_url: null
            }
          ]
        })
    });
    vi.stubGlobal("fetch", fetchMock);

    const film: CandidateFilm = {
      id: 8,
      title: "The Godfather",
      release_year: 1972,
      tmdb_id: 238
    };
    const { result } = renderHook(() => {
      const [, setFilms] = useState([film]);
      return useNomineeFilmEntry({
        films: [film],
        setFilms,
        setManualLoading: vi.fn(),
        setManualState: vi.fn()
      });
    });

    await act(async () => {
      await result.current.selectFilmFromPicker(film);
    });

    await waitFor(() => expect(result.current.creditOptions).toHaveLength(2));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/contenders/films/238/credits"),
      expect.objectContaining({ method: "GET" })
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/admin/films/8/credits"),
      expect.anything()
    );
    expect(result.current.creditOptions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tmdb_id: 1158,
          name: "Al Pacino",
          label: "Al Pacino -- Cast (as Michael Corleone)"
        }),
        expect.objectContaining({
          tmdb_id: 1776,
          name: "Francis Ford Coppola"
        })
      ])
    );
  });
});
