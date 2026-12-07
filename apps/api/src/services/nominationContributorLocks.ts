import type { DbClient } from "../data/db.js";
import { hasActingCircuitMappingForCategoryEdition } from "../data/repositories/circuitRepository.js";
import { hasDraftsStartedForCeremony } from "../data/repositories/draftRepository.js";
import { assertCeremonyContentEditable } from "../domain/ceremonyLifecycle.js";
import { AppError } from "../errors.js";

type NominationLockContext = {
  ceremony_id: number;
  category_edition_id: number;
  status: string;
};

async function assertStructureEditable(tx: DbClient, ceremonyId: number, status: string) {
  assertCeremonyContentEditable(status);
  if (await hasDraftsStartedForCeremony(tx, ceremonyId)) {
    throw new AppError(
      "DRAFTS_LOCKED",
      409,
      "Nominee structural changes are locked after drafts start"
    );
  }
}

/**
 * Adding or removing a contributor. Before the ceremony opens, the usual
 * structure lock applies. Once it is ACTIVE, only categories with an ACTING
 * Circuit mapping stay locked: the matcher compares contributor people only
 * there, so elsewhere an association cannot change scores.
 */
export async function assertContributorAssociationsEditable(
  tx: DbClient,
  meta: NominationLockContext
): Promise<void> {
  if (meta.status !== "ACTIVE") {
    await assertStructureEditable(tx, meta.ceremony_id, meta.status);
    return;
  }
  if (await hasActingCircuitMappingForCategoryEdition(tx, meta.category_edition_id)) {
    throw new AppError(
      "CEREMONY_CONTENT_LOCKED",
      409,
      "Contributor changes can affect Circuit scoring for this category"
    );
  }
}

/** Display overrides never affect scoring, so an ACTIVE ceremony allows them. */
export async function assertContributorDisplayEditable(
  tx: DbClient,
  meta: Pick<NominationLockContext, "ceremony_id" | "status">
): Promise<void> {
  if (meta.status === "ACTIVE") return;
  await assertStructureEditable(tx, meta.ceremony_id, meta.status);
}
