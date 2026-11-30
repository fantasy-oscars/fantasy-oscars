import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { MantineProvider } from "@ui";
import { CircuitTimelineScreen } from "@/features/circuitLeagues/screens/CircuitTimelineScreen";
import type { CircuitLeagueDetail } from "@/lib/types";
import { circuitLeagueDetail } from "./fixtures";

afterEach(cleanup);

function renderTimeline(detail: CircuitLeagueDetail) {
  render(
    <MantineProvider>
      <MemoryRouter>
        <CircuitTimelineScreen view={{ state: "ready", detail }} />
      </MemoryRouter>
    </MantineProvider>
  );
}

describe("circuit timeline screen", () => {
  it("shows the season's dated days, its windows, a break and the undated ceremony", () => {
    renderTimeline(circuitLeagueDetail());
    expect(screen.getByRole("heading", { name: "Timeline" })).toBeTruthy();
    expect(screen.getByText("Scoring days")).toBeTruthy();
    expect(screen.getByText("Add/drop windows")).toBeTruthy();
    expect(screen.getByText("Golden Reel 2027 · Nominations")).toBeTruthy();
    expect(screen.getByText("Golden Reel 2027 · Ceremony")).toBeTruthy();
    expect(screen.getByText("31 days later")).toBeTruthy();
    expect(screen.getAllByText(/Add\/drop window$/)).toHaveLength(3);
    expect(screen.getByRole("heading", { name: "Needs dates" })).toBeTruthy();
    expect(screen.getByText("Actors Guild · Guild Awards")).toBeTruthy();
    // Read-only: the only control is the way back.
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to season" })).toBeTruthy();
  });

  it("leaves a disabled event off the timeline", () => {
    const detail = circuitLeagueDetail();
    detail.events[0]!.enabled = false;
    renderTimeline({ ...detail, waiver_windows: [] });
    expect(screen.queryByText(/Golden Reel 2027/)).toBeNull();
    expect(screen.getByText("Directors Guild · Nominations")).toBeTruthy();
  });

  it("says so when no ceremony has dates", () => {
    const detail = circuitLeagueDetail();
    for (const event of detail.events) event.ceremonies = [];
    renderTimeline({ ...detail, waiver_windows: [] });
    expect(screen.getByText("No ceremonies yet.")).toBeTruthy();
  });

  it("shows the error state for a missing season", () => {
    render(
      <MantineProvider>
        <MemoryRouter>
          <CircuitTimelineScreen
            view={{ state: "error", message: "Season not found", notFound: true }}
          />
        </MemoryRouter>
      </MantineProvider>
    );
    expect(screen.getByText("Season not found.")).toBeTruthy();
  });
});
