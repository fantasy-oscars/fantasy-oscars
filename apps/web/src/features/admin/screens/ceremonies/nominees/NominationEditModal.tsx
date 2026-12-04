import { Modal, Stack } from "@ui";
import { useMemo } from "react";
import { NominationEditFilmSection } from "./NominationEditFilmSection";
import { NominationEditPeopleSection } from "./NominationEditPeopleSection";
import { useFilmCredits } from "./useFilmCredits";

export function NominationEditModal(props: {
  opened: boolean;
  isCeremonyOpen: boolean;
  nomination: null | {
    id: number;
    has_acting_circuit_mapping?: boolean;
    display_film_id?: number | null;
    display_film_tmdb_id?: number | null;
    film_title?: string | null;
    contributors?: Array<{
      nomination_contributor_id?: number;
      person_id: number;
      full_name: string;
      tmdb_id?: number | null;
      role_label: string | null;
      display_name_override?: string | null;
      display_role_override?: string | null;
      avatar_person_id_override?: number | null;
      sort_order: number;
    }>;
  };
  films: Array<{
    id: number;
    title: string;
    tmdb_id?: number | null;
    release_year?: number | null;
  }>;
  setPeopleQuery: (q: string) => void;
  people: Array<{ id: number; full_name: string; tmdb_id: number | null }>;
  peopleLoading: boolean;
  onClose: () => void;
  onLinkFilm: (
    filmId: number,
    tmdbId: number | null
  ) => Promise<
    | { ok: true; hydrated: boolean }
    | {
        ok: false;
        hydrated: boolean;
        error: string;
        errorCode?: string;
        errorDetails?: Record<string, unknown>;
      }
  >;
  onLinkPerson: (
    personId: number,
    tmdbId: number | null
  ) => Promise<
    | { ok: true; hydrated: boolean }
    | {
        ok: false;
        hydrated: boolean;
        error: string;
        errorCode?: string;
        errorDetails?: Record<string, unknown>;
      }
  >;
  onAddContributor: (
    nominationId: number,
    input: {
      person_id?: number;
      name?: string;
      tmdb_id?: number;
      role_label?: string;
    }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onRemoveContributor: (
    nominationId: number,
    nominationContributorId: number
  ) => Promise<void>;
  onUpdateContributorDisplay: (
    nominationId: number,
    nominationContributorId: number,
    input: {
      display_name_override?: string | null;
      display_role_override?: string | null;
      avatar_person_id_override?: number | null;
    }
  ) => Promise<void>;
  getFilmCredits: (filmId: number) => Promise<unknown | null>;
}) {
  const {
    opened,
    isCeremonyOpen,
    nomination,
    films,
    setPeopleQuery,
    people,
    peopleLoading,
    onClose,
    onLinkFilm,
    onLinkPerson,
    onAddContributor,
    onRemoveContributor,
    onUpdateContributorDisplay,
    getFilmCredits
  } = props;

  // The modal is always mounted (nomination may be null) so Mantine records the trigger
  // element on every open, including the first, and can return focus to it on close.
  const filmId = nomination?.display_film_id ?? null;
  const film = filmId
    ? (() => {
        const existing = films.find((f) => f.id === filmId);
        if (existing)
          return {
            id: existing.id,
            title: existing.title || nomination?.film_title || "Untitled film",
            tmdb_id: existing.tmdb_id ?? nomination?.display_film_tmdb_id ?? null
          };
        // Fallback: nominations payload is authoritative for this modal even if
        // the films cache is stale or missing this row.
        return {
          id: filmId,
          title: nomination?.film_title ?? "Untitled film",
          tmdb_id: nomination?.display_film_tmdb_id ?? null
        };
      })()
    : null;
  const { filmCredits, filmCreditsError, setFilmCredits } = useFilmCredits({
    filmId,
    filmTmdbId: film?.tmdb_id ?? null,
    getFilmCredits
  });

  const contributorRows = useMemo(() => {
    return (nomination?.contributors ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [nomination?.contributors]);
  const contributorAssociationsLocked =
    isCeremonyOpen && nomination?.has_acting_circuit_mapping !== false;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Edit nomination"
      centered
      size="lg"
      overlayProps={{ opacity: 0.35 }}
    >
      {nomination ? (
        <Stack gap="sm">
          <NominationEditFilmSection
            nominationFilmTitle={nomination.film_title ?? "—"}
            film={film}
            filmLinksLocked={isCeremonyOpen}
            onLinkFilm={onLinkFilm}
            onAfterLinkChange={() => {
              // Ensure contributor pickers don't show stale credits after unlinking/relinking.
              setFilmCredits(null);
            }}
          />

          <NominationEditPeopleSection
            nominationId={nomination.id}
            isCeremonyOpen={isCeremonyOpen}
            contributorAssociationsLocked={contributorAssociationsLocked}
            contributors={contributorRows}
            onPeopleQueryChange={setPeopleQuery}
            people={people}
            peopleLoading={peopleLoading}
            filmCredits={filmCredits}
            filmCreditsError={filmCreditsError}
            onLinkPerson={onLinkPerson}
            onAddContributor={onAddContributor}
            onRemoveContributor={onRemoveContributor}
            onUpdateContributorDisplay={onUpdateContributorDisplay}
          />
        </Stack>
      ) : null}
    </Modal>
  );
}
