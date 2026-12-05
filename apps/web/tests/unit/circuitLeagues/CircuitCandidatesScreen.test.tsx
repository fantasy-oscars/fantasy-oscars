import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MantineProvider } from "@ui";
import { DEFAULT_CIRCUIT_CANDIDATE_FILTERS } from "@/decisions/circuitCandidates";
import { CircuitCandidatesScreen } from "@/features/circuitLeagues/screens/CircuitCandidatesScreen";
import type { CircuitCandidate } from "@/lib/types";
import { circuitLeagueDetail } from "./fixtures";

afterEach(cleanup);

const candidates: CircuitCandidate[] = [
  {
    key: "21:900:701",
    category: { id: 21, name: "Best Actress", kind: "ACTING" },
    film: { tmdb_id: 900, title: "Wildwood", release_year: 2026, poster_url: null },
    performer: { tmdb_id: 701, name: "Nikki" },
    points: 2,
    owner: { user_id: 5, username: "avery", avatar_key: "fox" },
    ownership_status: "CURRENT",
    score_breakdown: [
      {
        ceremony_id: 1,
        ceremony_name: "Golden Reel 2027",
        kind: "NOMINATION",
        candidate_points: 2,
        credited_points: 2,
        members: [
          {
            user_id: 5,
            username: "avery",
            avatar_key: "fox",
            points: 2
          }
        ]
      }
    ]
  },
  {
    key: "20:901:",
    category: { id: 20, name: "Best Picture", kind: "FILM" },
    film: { tmdb_id: 901, title: "The Other Film", release_year: 2025, poster_url: null },
    performer: null,
    points: 1,
    owner: null,
    ownership_status: "NEVER",
    score_breakdown: [
      {
        ceremony_id: 2,
        ceremony_name: "Directors Guild",
        kind: "NOMINATION",
        candidate_points: 1,
        credited_points: 0,
        members: []
      }
    ]
  },
  {
    key: "20:902:",
    category: { id: 20, name: "Best Picture", kind: "FILM" },
    film: { tmdb_id: 902, title: "No Points", release_year: null, poster_url: null },
    performer: null,
    points: 0,
    owner: null,
    ownership_status: "NEVER",
    score_breakdown: []
  }
];

function renderCandidates(
  filters = DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
  candidateRows = candidates
) {
  const onFiltersChange = vi.fn();
  render(
    <MantineProvider>
      <MemoryRouter>
        <CircuitCandidatesScreen
          view={{
            state: "ready",
            detail: circuitLeagueDetail({ status: "IN_SEASON" }),
            candidates: candidateRows
          }}
          filters={filters}
          onFiltersChange={onFiltersChange}
        />
      </MemoryRouter>
    </MantineProvider>
  );
  return { onFiltersChange };
}

describe("CircuitCandidatesScreen", () => {
  it("renders a semantic five-column sortable table and the league owner", () => {
    renderCandidates();
    const table = screen.getByRole("table", { name: "Candidates" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(5);
    expect(within(table).getByRole("columnheader", { name: /Points/ })).toHaveAttribute(
      "aria-sort",
      "descending"
    );
    expect(within(table).getByText(/Wildwood/)).toBeTruthy();
    expect(within(table).getByText("Nikki")).toBeTruthy();
    expect(within(table).getAllByText("Not held")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Back to season" })).toHaveAttribute(
      "href",
      "/leagues/3/film-club/seasons/full/4"
    );
  });

  it("offers one combined Not held ownership filter", () => {
    renderCandidates();
    fireEvent.click(screen.getByRole("textbox", { name: "Ownership" }));
    expect(screen.getByRole("option", { name: "Not held" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Formerly held" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Never held" })).toBeNull();
  });

  it("sorts through accessible headers and opens keyboard-operable score details", async () => {
    const { onFiltersChange } = renderCandidates();
    fireEvent.click(screen.getByRole("button", { name: /Sort by Film/ }));
    expect(onFiltersChange).toHaveBeenCalledWith(
      expect.objectContaining({ sort: "film", direction: "asc" })
    );

    const scoreButton = screen.getByRole("button", {
      name: "Show scoring details for Wildwood: 2 pts"
    });
    fireEvent.click(scoreButton);
    expect(scoreButton).toHaveAttribute("aria-expanded", "true");
    expect(
      await screen.findByRole("dialog", { name: "Scoring details for Wildwood" })
    ).toBeTruthy();
    const detailHeading = await screen.findByText("Candidate points: 2 pts");
    expect(detailHeading.closest('[role="dialog"]')).toBeTruthy();
    expect(await screen.findByText("Golden Reel 2027 · Nomination")).toBeTruthy();
    expect(screen.getByText("Credited to")).toBeTruthy();
    expect(screen.getAllByText("avery").length).toBeGreaterThan(0);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Show scoring details for The Other Film: 1 pt"
      })
    );
    expect(
      await screen.findByText("Nobody held this candidate at scoring time.")
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Show scoring details for No Points: 0 pts" })
    ).toBeTruthy();
  });

  it("keeps live search in the URL-state callback and distinguishes filtered-empty", () => {
    const { onFiltersChange } = renderCandidates({
      ...DEFAULT_CIRCUIT_CANDIDATE_FILTERS,
      search: "absent"
    });
    expect(screen.getByText("No candidates match these filters.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy();

    cleanup();
    const next = renderCandidates();
    fireEvent.change(screen.getByRole("textbox", { name: "Film or performer" }), {
      target: { value: "Nikki" }
    });
    expect(next.onFiltersChange).toHaveBeenCalledWith(
      expect.objectContaining({ search: "Nikki" }),
      true
    );
    expect(onFiltersChange).not.toHaveBeenCalled();
  });
});
