import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MantineProvider } from "@ui";
import { NominationEditModal } from "@/features/admin/screens/ceremonies/nominees/NominationEditModal";

vi.mock("@/notifications", () => ({ notify: vi.fn() }));
import { notify } from "@/notifications";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const nominations = [
  {
    id: 1,
    display_film_id: 10,
    film_title: "Film X",
    has_acting_circuit_mapping: false,
    contributors: [
      {
        nomination_contributor_id: 11,
        person_id: 21,
        full_name: "Jane Campion",
        tmdb_id: 1001,
        role_label: "Director",
        sort_order: 0
      }
    ]
  },
  {
    id: 2,
    display_film_id: 20,
    film_title: "Film Y",
    has_acting_circuit_mapping: true,
    contributors: []
  }
];

// Mirrors the screen wiring: the trigger sets the nomination id and the open flag in the
// same update, and the modal has not been opened before the first click.
function Harness(props: {
  getFilmCredits?: (tmdbId: number) => Promise<unknown>;
  isCeremonyOpen?: boolean;
  onAddContributor?: (
    nominationId: number,
    input: {
      person_id?: number;
      name?: string;
      tmdb_id?: number;
      role_label?: string;
    }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const getFilmCredits = props.getFilmCredits ?? vi.fn();
  return (
    <MantineProvider>
      {nominations.map((n) => (
        <button
          key={n.id}
          type="button"
          onClick={() => {
            setEditingId(n.id);
            setOpen(true);
          }}
        >
          Edit {n.id}
        </button>
      ))}
      <NominationEditModal
        opened={open}
        isCeremonyOpen={props.isCeremonyOpen ?? false}
        nomination={nominations.find((n) => n.id === editingId) ?? null}
        films={[
          { id: 10, title: "Film X", tmdb_id: 100 },
          { id: 20, title: "Film Y", tmdb_id: 200 }
        ]}
        setPeopleQuery={() => {}}
        people={[]}
        peopleLoading={false}
        onClose={() => setOpen(false)}
        onLinkFilm={vi.fn()}
        onLinkPerson={vi.fn()}
        onAddContributor={
          props.onAddContributor ?? vi.fn(async () => ({ ok: true as const }))
        }
        onRemoveContributor={vi.fn()}
        onUpdateContributorDisplay={vi.fn()}
        getFilmCredits={getFilmCredits}
      />
    </MantineProvider>
  );
}

describe("<NominationEditModal />", () => {
  it("returns focus to the trigger when Escape closes it on the first open", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Edit 1" });
    await user.click(trigger);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("does not offer the previous film's credits after switching nominations", async () => {
    const user = userEvent.setup();
    const seen: Array<unknown> = [];
    const getFilmCredits = vi.fn((filmId: number) => {
      if (filmId === 100) {
        return Promise.resolve({
          cast: [],
          crew: [
            {
              tmdb_id: 1,
              name: "Jane Campion",
              department: "Directing",
              job: "Director"
            }
          ]
        });
      }
      // Film Y never resolves, so any X credit still shown would be stale.
      return new Promise<unknown>((resolve) => seen.push(resolve));
    });
    render(<Harness getFilmCredits={getFilmCredits} />);

    await user.click(screen.getByRole("button", { name: "Edit 1" }));
    await screen.findByRole("dialog");
    await waitFor(() => expect(getFilmCredits).toHaveBeenCalledWith(100));
    await user.click(screen.getByRole("textbox", { name: "Add contributor" }));
    await user.type(screen.getByRole("textbox", { name: "Add contributor" }), "Jane");
    expect(
      await screen.findByRole("option", {
        name: "Jane Campion — Director",
        hidden: true
      })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Edit 2" }));
    await screen.findByRole("dialog");
    await waitFor(() => expect(getFilmCredits).toHaveBeenCalledWith(200));
    await user.click(screen.getByRole("textbox", { name: "Add contributor" }));
    expect(
      screen.queryByRole("option", {
        name: "Jane Campion — Director",
        hidden: true
      })
    ).toBeNull();
  });

  it("saves the selected film credit's role with the contributor", async () => {
    const user = userEvent.setup();
    const onAddContributor = vi.fn(async () => ({ ok: true as const }));
    const getFilmCredits = vi.fn(() =>
      Promise.resolve({
        cast: [],
        crew: [
          {
            tmdb_id: 1,
            name: "Jane Campion",
            department: "Directing",
            job: "Director"
          }
        ]
      })
    );
    render(
      <Harness getFilmCredits={getFilmCredits} onAddContributor={onAddContributor} />
    );

    await user.click(screen.getByRole("button", { name: "Edit 1" }));
    await screen.findByRole("dialog");
    await waitFor(() => expect(getFilmCredits).toHaveBeenCalledWith(100));
    const input = screen.getByRole("textbox", { name: "Add contributor" });
    await user.type(input, "Jane");
    await user.click(
      await screen.findByRole("option", {
        name: "Jane Campion — Director",
        hidden: true
      })
    );

    await waitFor(() =>
      expect(onAddContributor).toHaveBeenCalledWith(1, {
        tmdb_id: 1,
        name: "Jane Campion",
        role_label: "Director"
      })
    );
    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("keeps the selection visible and reports a contributor save failure", async () => {
    const user = userEvent.setup();
    const onAddContributor = vi.fn(async () => ({
      ok: false as const,
      error: "Ceremony content is locked"
    }));
    const getFilmCredits = vi.fn(() =>
      Promise.resolve({
        cast: [],
        crew: [
          {
            tmdb_id: 1,
            name: "Jane Campion",
            department: "Directing",
            job: "Director"
          }
        ]
      })
    );
    render(
      <Harness getFilmCredits={getFilmCredits} onAddContributor={onAddContributor} />
    );

    await user.click(screen.getByRole("button", { name: "Edit 1" }));
    await screen.findByRole("dialog");
    const input = screen.getByRole("textbox", { name: "Add contributor" });
    await user.type(input, "Jane");
    await user.click(
      await screen.findByRole("option", {
        name: "Jane Campion — Director",
        hidden: true
      })
    );

    expect(input).toHaveValue("Jane");
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Could not add contributor",
        message: "Ceremony content is locked"
      })
    );
  });

  it("keeps film-category contributor controls available but locks TMDB links after opening", async () => {
    const user = userEvent.setup();
    render(<Harness isCeremonyOpen />);

    await user.click(screen.getByRole("button", { name: "Edit 1" }));
    await screen.findByRole("dialog");

    expect(screen.getByText(/does not use Circuit person matching/)).toBeInTheDocument();
    const addContributorInput = screen.getByRole("textbox", { name: "Add contributor" });
    expect(addContributorInput).toBeInTheDocument();
    await user.type(addContributorInput, "Director");
    expect(addContributorInput).toHaveValue("Director");
    expect(
      screen.getByRole("button", { name: "Remove contributor" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Link contributor to TMDB" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Link film to TMDB" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Contributor display settings" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Contributor display settings" })
    );
    expect(
      screen.getByRole("textbox", { name: "Display name override" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save display settings" })
    ).toBeInTheDocument();
  });

  it("keeps contributor associations locked when the Circuit category uses person matching", async () => {
    const user = userEvent.setup();
    render(<Harness isCeremonyOpen />);

    await user.click(screen.getByRole("button", { name: "Edit 2" }));
    await screen.findByRole("dialog");

    expect(screen.getByText(/affects Circuit person matching/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Add contributor" })).toBeNull();
  });
});
