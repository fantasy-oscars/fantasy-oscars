import { Box, Group, Stack, Text } from "@ui";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AdminCeremonyNomineesOrchestration } from "@/orchestration/adminCeremoniesNominees";
import { useReorderSensors } from "@/shared/dnd/useReorderSensors";
import { FormStatus } from "@/shared/forms";
import { notify } from "@/notifications";
import { StandardCard } from "@/primitives";
import { CandidatePoolAccordion } from "@/features/admin/ui/ceremonies/nominees/CandidatePoolAccordion";
import { CreateNominationPanel } from "@/features/admin/ui/ceremonies/nominees/CreateNominationPanel";
import type { SelectedContributor } from "@/features/admin/ui/ceremonies/nominees/PeopleCombobox";
import { CategoryNominationSection } from "./nominees/CategoryNominationSection";
import { NominationEditModal } from "./nominees/NominationEditModal";
import type { CeremonyStatus } from "@/decisions/ceremonyLifecycle";
import "@/primitives/baseline.css";

export function AdminCeremoniesNomineesScreen(props: {
  o: AdminCeremonyNomineesOrchestration;
  ceremonyStatus: CeremonyStatus;
}) {
  const { o, ceremonyStatus } = props;

  const {
    candidateUploading,
    candidateUploadState,
    manualLoading,
    manualState,
    categories,
    films,
    filmsLoading,
    nominations,
    nominationsLoading,
    nominationsState,
    selectedCategoryId,
    setSelectedCategoryId,
    selectedCategory,
    filmInput,
    songTitle,
    setSongTitle,
    creditsLoading,
    creditsState,
    creditOptions,
    selectedContributors,
    setSelectedContributors,
    pendingContributorInput,
    setPendingContributorInput
  } = o;

  const {
    resetCandidates,
    resetManual,
    resolveFilmSelection,
    uploadCandidateFilms,
    loadNominations,
    createNomination,
    deleteNomination,
    reorderNominationsInCategory,
    linkFilmTmdb,
    linkPersonTmdb,
    addNominationContributor,
    removeNominationContributor,
    updateNominationContributorDisplay
  } = o.actions;

  useEffect(() => {
    void loadNominations();
  }, [loadNominations]);

  const [candidateOpen, setCandidateOpen] = useState<string | null>(null);

  const requiresContributor = selectedCategory?.unit_kind === "PERFORMANCE";
  const localContributorOptions = useMemo(
    () =>
      creditOptions.map((c) => ({
        key: `tmdb:${c.tmdb_id}`,
        name: c.name,
        tmdb_id: c.tmdb_id,
        label: c.label
      })),
    [creditOptions]
  );
  const contributorInstanceIdRef = useRef(1);
  const addSelectedContributor = (contributor: SelectedContributor) => {
    const instanceId = contributorInstanceIdRef.current;
    contributorInstanceIdRef.current += 1;
    setSelectedContributors((prev) => [
      ...prev,
      {
        ...contributor,
        // Keep source identity (name/tmdb) but make each attachment distinct.
        key: `${contributor.key}#${instanceId}`
      }
    ]);
    setPendingContributorInput("");
  };
  const removeSelectedContributor = (key: string) => {
    setSelectedContributors((prev) => prev.filter((c) => c.key !== key));
  };

  const candidateLoaded = useMemo(() => {
    const msg = candidateUploadState?.message ?? "";
    return Boolean(candidateUploadState?.ok && /^Loaded candidates/i.test(msg));
  }, [candidateUploadState?.message, candidateUploadState?.ok]);

  const giconCheck = String.fromCharCode(0xe5ca);

  const sensors = useReorderSensors(4);
  // Only sections the admin has toggled are stored; the rest stay collapsed exactly while
  // they are empty. Seeding a value per category on first sight froze "collapsed" whenever
  // categories loaded before their nominations.
  const [collapsedByCategoryId, setCollapsedByCategoryId] = useState<
    Record<number, boolean>
  >({});
  const [editingNominationId, setEditingNominationId] = useState<number | null>(null);
  // The modal is mounted from the start so every open, including the first, records the trigger for focus return.
  const [editOpen, setEditOpen] = useState(false);

  return (
    <Stack className="stack-lg" mt="md" gap="lg">
      <CandidatePoolAccordion
        open={candidateOpen}
        setOpen={setCandidateOpen}
        candidateLoaded={candidateLoaded}
        candidateUploading={candidateUploading}
        candidateUploadState={candidateUploadState}
        onPickFile={(file) => o.actions.onCandidateFile(file)}
        onUpload={() => void uploadCandidateFilms()}
        onReset={resetCandidates}
      />

      <CreateNominationPanel
        categories={categories.map((c) => ({
          id: c.id,
          label: c.family_name ?? `Category ${c.id}`
        }))}
        selectedCategoryId={selectedCategoryId}
        setSelectedCategoryId={setSelectedCategoryId}
        films={films}
        filmsLoading={filmsLoading}
        filmInput={filmInput}
        onFilmChange={(v) => void resolveFilmSelection(v)}
        onCreateUnlinkedFilm={o.actions.createUnlinkedFilmFromInput}
        onSelectTmdbFilmCandidate={o.actions.selectTmdbFilmCandidate}
        onFilmPick={(film) => void o.actions.selectFilmFromPicker(film)}
        unitKind={selectedCategory?.unit_kind ?? null}
        songTitle={songTitle}
        setSongTitle={setSongTitle}
        requiresContributor={Boolean(requiresContributor)}
        creditsLoading={creditsLoading}
        creditsState={creditsState}
        localContributorOptions={localContributorOptions}
        pendingContributorInput={pendingContributorInput}
        setPendingContributorInput={setPendingContributorInput}
        selectedContributors={selectedContributors}
        onAddSelectedContributor={addSelectedContributor}
        onRemoveSelectedContributor={removeSelectedContributor}
        manualLoading={manualLoading}
        manualState={manualState}
        fieldErrors={o.fieldErrors}
        onEditField={o.clearFieldError}
        onCreateNomination={() => void createNomination()}
        onReset={resetManual}
        checkIconChar={giconCheck}
      />

      <StandardCard className="wizard-panel">
        <Stack className="stack-sm" gap="sm">
          <Group justify="space-between" wrap="nowrap">
            <Text fw="var(--fo-font-weight-bold)">Review nominations</Text>
            <Box component="span" className="pill">
              {nominations.length}
            </Box>
          </Group>

          {nominationsState?.ok === false ? (
            <FormStatus loading={false} result={nominationsState} />
          ) : null}

          <Stack gap="md" className="nomination-groups">
            {categories.map((c) => {
              return (
                <CategoryNominationSection
                  key={c.id}
                  category={c}
                  nominations={nominations.filter((n) => n.category_edition_id === c.id)}
                  collapsed={
                    collapsedByCategoryId[c.id] ??
                    nominations.filter((n) => n.category_edition_id === c.id).length === 0
                  }
                  setCollapsed={(next) =>
                    setCollapsedByCategoryId((prev) => ({
                      ...prev,
                      [c.id]: next
                    }))
                  }
                  sensors={sensors}
                  nominationsLoading={nominationsLoading}
                  onRemoveNomination={(id) => void deleteNomination(id)}
                  onEditNomination={(id) => {
                    setEditingNominationId(id);
                    setEditOpen(true);
                  }}
                  onReorder={(categoryId, ids) =>
                    void reorderNominationsInCategory(categoryId, ids)
                  }
                />
              );
            })}
          </Stack>
        </Stack>
      </StandardCard>

      <NominationEditModal
        opened={editOpen}
        isCeremonyOpen={ceremonyStatus === "ACTIVE"}
        nomination={
          editingNominationId
            ? (nominations.find((n) => n.id === editingNominationId) ?? null)
            : null
        }
        films={films}
        setPeopleQuery={o.setPeopleQuery}
        people={o.peopleResults}
        peopleLoading={o.peopleLoading}
        onClose={() => {
          o.setPeopleQuery("");
          setEditOpen(false);
        }}
        onLinkFilm={linkFilmTmdb}
        onLinkPerson={linkPersonTmdb}
        getFilmCredits={(filmId) => o.actions.getFilmCredits(filmId)}
        onAddContributor={async (nominationId, input) => {
          const result = await addNominationContributor(nominationId, input);
          if (result.ok) {
            notify({
              id: "admin.nominees.contributor.add.success",
              severity: "success",
              trigger_type: "user_action",
              scope: "local",
              durability: "ephemeral",
              requires_decision: false,
              message: "Contributor added"
            });
          }
          return result;
        }}
        onRemoveContributor={async (nominationId, nominationContributorId) => {
          const ok = await removeNominationContributor(
            nominationId,
            nominationContributorId
          );
          if (ok) {
            notify({
              id: "admin.nominees.contributor.remove.success",
              severity: "success",
              trigger_type: "user_action",
              scope: "local",
              durability: "ephemeral",
              requires_decision: false,
              message: "Contributor removed"
            });
          }
        }}
        onUpdateContributorDisplay={async (
          nominationId,
          nominationContributorId,
          input
        ) => {
          const ok = await updateNominationContributorDisplay(
            nominationId,
            nominationContributorId,
            input
          );
          if (ok) {
            notify({
              id: "admin.nominees.contributor.display.update.success",
              severity: "success",
              trigger_type: "user_action",
              scope: "local",
              durability: "ephemeral",
              requires_decision: false,
              message: "Contributor display updated"
            });
          }
        }}
      />
    </Stack>
  );
}
