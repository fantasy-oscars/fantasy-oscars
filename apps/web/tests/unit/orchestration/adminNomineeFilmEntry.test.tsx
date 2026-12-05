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
import { usePeopleSearch } from "@/orchestration/admin/ceremonyNominees/usePeopleSearch";

const fetchMock = vi.fn();

function FilmSearchHarness(
  props: { films?: CandidateFilm[]; filmsLoading?: boolean } = {}
) {
  const [value, setValue] = useState("");
  return (
    <FilmCombobox
      label="Film"
      value={value}
      localOptionsLoading={props.filmsLoading}
      onChange={setValue}
      onCreateUnlinked={() => {}}
      onSelectTmdbCandidate={() => {}}
      films={props.films ?? []}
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
        localOptionsLoading={entry.creditsLoading}
        onSelectContributor={() => {}}
      />
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("usePeopleSearch", () => {
  it("cancels a pending search when its query is cleared", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => usePeopleSearch());

    act(() => result.current.setPeopleQuery("Nikki"));
    act(() => result.current.setPeopleQuery(""));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.peopleState).toBeNull();
  });

  it("ignores an in-flight response after its query is cleared", async () => {
    vi.useFakeTimers();
    let resolveResponse:
      | ((response: {
          ok: boolean;
          status: number;
          json: () => Promise<unknown>;
        }) => void)
      | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveResponse = resolve;
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => usePeopleSearch());

    act(() => result.current.setPeopleQuery("Nikki"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => result.current.setPeopleQuery(""));
    await act(async () => {
      resolveResponse?.({
        ok: false,
        status: 429,
        json: () =>
          Promise.resolve({
            error: { code: "RATE_LIMITED", message: "Too many requests" }
          })
      });
      await Promise.resolve();
    });

    expect(result.current.peopleState).toBeNull();
    expect(result.current.peopleLoading).toBe(false);
  });
});

describe("useNomineeFilmEntry", () => {
  it("uses saved film credits before falling back to TMDB people search", async () => {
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
      if (input.includes("/admin/people/tmdb-search")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              results: [
                {
                  tmdb_id: 999,
                  name: "New Actor",
                  known_for_department: "Acting",
                  profile_url: null,
                  linked_person_id: null,
                  linked_person_name: null
                }
              ]
            })
        });
      }
      if (input.endsWith("/admin/films/8/credits")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              credits: {
                cast: [
                  {
                    tmdb_id: 1158,
                    name: "Al Pacino",
                    character: "Michael Corleone",
                    order: 1,
                    profile_path: null
                  }
                ],
                crew: []
              }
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
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/admin/people/tmdb-search"),
      expect.anything()
    );

    await user.type(screen.getByRole("textbox", { name: "Contributor" }), "New Actor");
    expect(
      await screen.findByRole("option", {
        name: /New Actor\s+Acting/,
        hidden: true
      })
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/people/tmdb-search?q=New%20Actor"),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("searches saved films first without calling the external API", async () => {
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(
      <MantineProvider>
        <FilmSearchHarness
          films={[
            {
              id: 8,
              title: "The Godfather",
              release_year: 1972,
              tmdb_id: 238
            }
          ]}
        />
      </MantineProvider>
    );

    await user.type(screen.getByRole("textbox", { name: "Film" }), "godfather");

    expect(
      await screen.findByRole("option", { name: /The Godfather/, hidden: true })
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("waits for saved films to load before falling back to TMDB", async () => {
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    const { rerender } = render(
      <MantineProvider>
        <FilmSearchHarness filmsLoading />
      </MantineProvider>
    );

    await user.type(screen.getByRole("textbox", { name: "Film" }), "godfather");
    expect(await screen.findByText("Loading saved films...")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    rerender(
      <MantineProvider>
        <FilmSearchHarness
          films={[
            {
              id: 8,
              title: "The Godfather",
              release_year: 1972,
              tmdb_id: 238
            }
          ]}
        />
      </MantineProvider>
    );
    expect(
      await screen.findByRole("option", { name: /The Godfather/, hidden: true })
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("searches TMDB automatically when no saved film matches", async () => {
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

    await user.click(screen.getByRole("option", { name: /The Godfather/, hidden: true }));
    await new Promise((resolve) => setTimeout(resolve, 550));
    expect(
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes("/admin/films/tmdb-search")
      )
    ).toHaveLength(1);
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
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            credits: {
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
            }
          })
      })
    );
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
      expect.stringContaining("/admin/films/8/credits"),
      expect.objectContaining({ method: "GET" })
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/contenders/films/238/credits"),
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

  it("uses the shared server-side credit flow when saved film credits are missing", async () => {
    fetchMock.mockImplementation(() => {
      const credits = {
        credits: {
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
        },
        stale: false,
        refresh_error: null
      };
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(credits)
      });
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

    await waitFor(() => expect(result.current.creditOptions).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/films/8/credits"),
      expect.objectContaining({ method: "GET" })
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/contenders/films/238/credits"),
      expect.anything()
    );
  });
});
