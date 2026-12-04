import express from "express";
import type { Router } from "express";
import type { Pool } from "pg";
import { AuthedRequest } from "../../auth/middleware.js";
import { type DbClient, query, runInTransaction } from "../../data/db.js";
import { insertAdminAudit } from "../../data/repositories/adminAuditRepository.js";
import { hasActingCircuitMappingForCategoryEdition } from "../../data/repositories/circuitRepository.js";
import { rebuildCircuitScoresAfterWrite } from "../../services/circuit/circuitScoring.js";
import { hasDraftsStartedForCeremony } from "../../data/repositories/draftRepository.js";
import { AppError, validationError } from "../../errors.js";
import { assertCeremonyContentEditable } from "../../domain/ceremonyLifecycle.js";
import {
  adminContributorAddBody,
  adminNominationIdParam
} from "@fantasy-oscars/shared/schemas";
import { parseBody, parseParams } from "../../utils/validate.js";

export function registerAdminNominationContributorsAddRoute({
  router,
  client
}: {
  router: Router;
  client: DbClient;
}): void {
  router.post(
    "/nominations/:id/contributors",
    async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      try {
        const { id: nominationId } = parseParams(adminNominationIdParam, req.params);

        const {
          person_id: personId,
          name,
          tmdb_id: tmdbId,
          role_label: roleLabel
        } = parseBody(adminContributorAddBody, req.body);
        const result = await runInTransaction(client as Pool, async (tx) => {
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

          let resolvedPersonId: number | null = null;
          if (personId && Number.isFinite(personId)) {
            const { rows: personRows } = await query<{ id: number }>(
              tx,
              `SELECT id::int FROM person WHERE id = $1`,
              [Number(personId)]
            );
            if (!personRows[0]?.id)
              throw new AppError("NOT_FOUND", 404, "Person not found");
            resolvedPersonId = personRows[0].id;
          } else if (tmdbId && Number.isFinite(tmdbId)) {
            if (!name) {
              throw validationError("name is required when providing tmdb_id", ["name"]);
            }
            const { rows: personRows } = await query<{ id: number }>(
              tx,
              `INSERT INTO person (full_name, tmdb_id, external_ids, updated_at)
               VALUES ($1, $2::int, jsonb_build_object('tmdb_id', $2::int), now())
               ON CONFLICT (tmdb_id)
               DO UPDATE SET full_name = EXCLUDED.full_name, updated_at = now()
               RETURNING id::int`,
              [name, Number(tmdbId)]
            );
            resolvedPersonId = personRows[0]?.id ?? null;
          } else {
            const { rows: personRows } = await query<{ id: number }>(
              tx,
              `INSERT INTO person (full_name) VALUES ($1) RETURNING id::int`,
              [name]
            );
            resolvedPersonId = personRows[0]?.id ?? null;
          }

          if (!resolvedPersonId)
            throw new AppError("INTERNAL_ERROR", 500, "Failed to resolve person");

          const { rows: sortRows } = await query<{ max: number | null }>(
            tx,
            `SELECT COALESCE(MAX(sort_order), -1)::int AS max
             FROM nomination_contributor
             WHERE nomination_id = $1`,
            [nominationId]
          );
          const nextSortOrder = (sortRows[0]?.max ?? -1) + 1;

          const { rows: insertedRows } = await query<{ id: number }>(
            tx,
            `INSERT INTO nomination_contributor (nomination_id, person_id, role_label, sort_order)
             VALUES ($1, $2, $3, $4)
             RETURNING id::int`,
            [nominationId, resolvedPersonId, roleLabel || null, nextSortOrder]
          );
          const nominationContributorId = insertedRows[0]?.id ?? null;
          if (!nominationContributorId)
            throw new AppError("INTERNAL_ERROR", 500, "Failed to add contributor");

          const { rows: peopleRows } = await query<{
            id: number;
            full_name: string;
            tmdb_id: number | null;
            profile_url: string | null;
          }>(
            tx,
            `SELECT id::int, full_name, tmdb_id::int, profile_url
             FROM person WHERE id = $1`,
            [resolvedPersonId]
          );

          return {
            ceremony_id: meta.ceremony_id,
            nomination_contributor_id: nominationContributorId,
            person: peopleRows[0]
          };
        });

        if (req.auth?.sub) {
          await insertAdminAudit(client as Pool, {
            actor_user_id: Number(req.auth.sub),
            action: "add_nomination_contributor",
            target_type: "nomination",
            target_id: nominationId,
            meta: { person_id: result.person?.id ?? null }
          });
        }

        const { ceremony_id: ceremonyId, ...created } = result;
        await rebuildCircuitScoresAfterWrite(
          client as Pool,
          { ceremonyId },
          "add_nomination_contributor"
        );

        return res.status(201).json({ ok: true, ...created });
      } catch (err) {
        next(err);
      }
    }
  );
}
