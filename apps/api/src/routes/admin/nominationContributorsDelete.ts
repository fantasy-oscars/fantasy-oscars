import express from "express";
import type { Router } from "express";
import type { Pool } from "pg";
import { AuthedRequest } from "../../auth/middleware.js";
import { type DbClient, query, runInTransaction } from "../../data/db.js";
import { insertAdminAudit } from "../../data/repositories/adminAuditRepository.js";
import { hasActingCircuitMappingForCategoryEdition } from "../../data/repositories/circuitRepository.js";
import { rebuildCircuitScoresAfterWrite } from "../../services/circuit/circuitScoring.js";
import { hasDraftsStartedForCeremony } from "../../data/repositories/draftRepository.js";
import { AppError } from "../../errors.js";
import { assertCeremonyContentEditable } from "../../domain/ceremonyLifecycle.js";
import { adminContributorParams } from "@fantasy-oscars/shared/schemas";
import { parseParams } from "../../utils/validate.js";

export function registerAdminNominationContributorsDeleteRoute({
  router,
  client
}: {
  router: Router;
  client: DbClient;
}): void {
  router.delete(
    "/nominations/:id/contributors/:contributorId",
    async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      try {
        const { id: nominationId, contributorId } = parseParams(
          adminContributorParams,
          req.params
        );

        const ceremonyId = await runInTransaction(client as Pool, async (tx) => {
          const { rows: metaRows } = await query<{
            ceremony_id: number;
            category_edition_id: number;
            status: string;
          }>(
            tx,
            `SELECT ce.ceremony_id::int AS ceremony_id,
                    ce.id::int AS category_edition_id,
                    c.status
             FROM nomination n
             JOIN category_edition ce ON ce.id = n.category_edition_id
             JOIN ceremony c ON c.id = ce.ceremony_id
             WHERE n.id = $1`,
            [nominationId]
          );
          const meta = metaRows[0];
          if (!meta) throw new AppError("NOT_FOUND", 404, "Nomination not found");
          if (meta.status === "ACTIVE") {
            if (
              await hasActingCircuitMappingForCategoryEdition(
                tx,
                meta.category_edition_id
              )
            ) {
              throw new AppError(
                "CEREMONY_CONTENT_LOCKED",
                409,
                "Contributor changes can affect Circuit scoring for this category"
              );
            }
          } else {
            assertCeremonyContentEditable(meta.status);
            const draftsStarted = await hasDraftsStartedForCeremony(tx, meta.ceremony_id);
            if (draftsStarted) {
              throw new AppError(
                "DRAFTS_LOCKED",
                409,
                "Nominee structural changes are locked after drafts start"
              );
            }
          }

          const { rowCount } = await query(
            tx,
            `DELETE FROM nomination_contributor
             WHERE id = $1 AND nomination_id = $2`,
            [contributorId, nominationId]
          );
          if (!rowCount) throw new AppError("NOT_FOUND", 404, "Contributor not found");
          return meta.ceremony_id;
        });

        if (req.auth?.sub) {
          await insertAdminAudit(client as Pool, {
            actor_user_id: Number(req.auth.sub),
            action: "remove_nomination_contributor",
            target_type: "nomination",
            target_id: nominationId,
            meta: { nomination_contributor_id: contributorId }
          });
        }

        await rebuildCircuitScoresAfterWrite(
          client as Pool,
          { ceremonyId },
          "remove_nomination_contributor"
        );

        return res.status(200).json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );
}
