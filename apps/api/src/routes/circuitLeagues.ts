import express from "express";
import type { Router } from "express";
import type { Pool } from "pg";
import {
  circuitClaimBody,
  circuitClaimEditBody,
  circuitClaimOrderBody,
  circuitClaimParams,
  circuitLeagueCategoriesBody,
  circuitLeagueCeremonyParams,
  circuitLeagueEventsBody,
  circuitLeagueInviteParams,
  circuitLeagueSettingsBody,
  circuitDropBody,
  circuitFreeAgentBody,
  circuitQueueAddBody,
  circuitQueueItemParams,
  circuitQueueOrderBody,
  idAndUserIdParams,
  idParam,
  inviteeSearchQuerySchema,
  seasonLabelBodySchema,
  seasonMemberRefBodySchema
} from "@fantasy-oscars/shared/schemas";
import { requireAuth, type AuthedRequest } from "../auth/middleware.js";
import { hasSuperAdminAccess } from "../auth/roles.js";
import {
  getCircuitLeagueDetail,
  initializeCircuitLeague,
  joinCircuitLeague,
  leaveCircuitLeague,
  setCircuitLeagueCategories,
  setCircuitLeagueEvents,
  updateCircuitLeagueSettingsFor,
  type Viewer
} from "../services/circuit/circuitLeagues.js";
import {
  createCircuitLinkInvite,
  createCircuitUserInvite,
  listCircuitInvites,
  revokeCircuitInviteFor,
  searchCircuitInviteesFor
} from "../services/circuit/circuitInvites.js";
import {
  addCircuitFreeAgent,
  dropCircuitSelection,
  getCircuitRoster,
  getCircuitRosters,
  listCircuitLeagueTransactions
} from "../services/circuit/circuitOwnership.js";
import {
  getCircuitLeagueDraftSnapshot,
  startCircuitDraft
} from "../services/circuit/circuitDraft.js";
import {
  addToCircuitQueue,
  getCircuitQueue,
  removeFromCircuitQueue,
  reorderCircuitQueue,
  stageInCircuitQueue,
  unstageFromCircuitQueue
} from "../services/circuit/circuitQueue.js";
import {
  getCircuitCeremonyBreakdown,
  getCircuitScoringContenders,
  getCircuitStandings
} from "../services/circuit/circuitStandings.js";
import { getCircuitCandidates } from "../services/circuit/circuitCandidates.js";
import {
  createCircuitWaiverClaim,
  getCircuitWaiverClaims,
  getCircuitWaiverResults,
  getCircuitWaivers,
  rankCircuitWaiverClaims,
  updateCircuitWaiverClaimFor,
  withdrawCircuitWaiverClaimFor
} from "../services/circuit/circuitWaivers.js";
import { parseBody, parseParams, parseQuery } from "../utils/validate.js";

// One Circuit competition in a league: its setup, members and initialisation,
// then the draft queue, rosters, transactions, waiver claims and standings. Setup responses are the league's full detail
// and roster writes return the roster, so a screen can re-render from either.
export function createCircuitLeaguesRouter(pool: Pool, authSecret: string): Router {
  const router = express.Router();
  router.use(requireAuth(authSecret));

  const viewerOf = (req: AuthedRequest): Viewer => ({
    userId: Number(req.auth?.sub),
    isSuperAdmin: hasSuperAdminAccess(req.auth)
  });

  router.get("/:id", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitLeagueDetail(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id/settings", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const patch = parseBody(circuitLeagueSettingsBody, req.body);
      return res
        .status(200)
        .json(await updateCircuitLeagueSettingsFor(pool, id, viewerOf(req), patch));
    } catch (err) {
      next(err);
    }
  });

  router.put("/:id/events", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { events } = parseBody(circuitLeagueEventsBody, req.body);
      return res
        .status(200)
        .json(await setCircuitLeagueEvents(pool, id, viewerOf(req), events));
    } catch (err) {
      next(err);
    }
  });

  router.put("/:id/categories", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { categories } = parseBody(circuitLeagueCategoriesBody, req.body);
      return res
        .status(200)
        .json(await setCircuitLeagueCategories(pool, id, viewerOf(req), categories));
    } catch (err) {
      next(err);
    }
  });

  const actions = [
    ["/:id/join", joinCircuitLeague],
    ["/:id/leave", leaveCircuitLeague],
    ["/:id/initialize", initializeCircuitLeague]
  ] as const;

  for (const [path, action] of actions) {
    router.post(path, async (req: AuthedRequest, res, next) => {
      try {
        const { id } = parseParams(idParam, req.params);
        return res.status(200).json(await action(pool, id, viewerOf(req)));
      } catch (err) {
        next(err);
      }
    });
  }

  // Invites, for the commissioner while the league takes players. Each write
  // returns the pending invites; a new link also returns its token, once.
  router.get("/:id/invites", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await listCircuitInvites(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/invites", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { label } = parseBody(seasonLabelBodySchema, req.body ?? {});
      return res
        .status(201)
        .json(await createCircuitLinkInvite(pool, id, viewerOf(req), label ?? null));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/user-invites", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { user_id, username } = parseBody(seasonMemberRefBodySchema, req.body);
      const { created, invites } = await createCircuitUserInvite(
        pool,
        id,
        viewerOf(req),
        {
          userId: user_id,
          username: username ?? null
        }
      );
      return res.status(created ? 201 : 200).json({ invites });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/invites/:inviteId/revoke", async (req: AuthedRequest, res, next) => {
    try {
      const { id, inviteId } = parseParams(circuitLeagueInviteParams, req.params);
      return res
        .status(200)
        .json(await revokeCircuitInviteFor(pool, id, viewerOf(req), inviteId));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/invitees", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { q } = parseQuery(inviteeSearchQuerySchema, req.query);
      return res
        .status(200)
        .json(await searchCircuitInviteesFor(pool, id, viewerOf(req), q));
    } catch (err) {
      next(err);
    }
  });

  // Starts the league's one draft; the response is the draft and its seats.
  router.post("/:id/draft", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(201).json(await startCircuitDraft(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  // The snapshot of the league's draft (as GET /circuit-drafts/:id/snapshot);
  // 404 until the draft has started.
  router.get("/:id/draft", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res
        .status(200)
        .json(await getCircuitLeagueDraftSnapshot(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/roster", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitRoster(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/members/:userId/roster", async (req: AuthedRequest, res, next) => {
    try {
      const { id, userId } = parseParams(idAndUserIdParams, req.params);
      return res
        .status(200)
        .json(await getCircuitRoster(pool, id, viewerOf(req), userId));
    } catch (err) {
      next(err);
    }
  });

  // Every member's roster with its points, for the final rosters.
  router.get("/:id/rosters", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitRosters(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/transactions", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res
        .status(200)
        .json(await listCircuitLeagueTransactions(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/drops", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { selection_id } = parseBody(circuitDropBody, req.body);
      return res
        .status(200)
        .json(await dropCircuitSelection(pool, id, viewerOf(req), selection_id));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/free-agents", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const body = parseBody(circuitFreeAgentBody, req.body);
      return res.status(200).json(
        await addCircuitFreeAgent(pool, id, viewerOf(req), {
          selectionId: body.selection_id,
          dropSelectionId: body.drop_selection_id
        })
      );
    } catch (err) {
      next(err);
    }
  });

  // The viewer's own draft queue, editable before and during the draft. Each
  // write returns the whole queue, top first.
  router.get("/:id/queue", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitQueue(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/queue", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { selection_id } = parseBody(circuitQueueAddBody, req.body);
      const { added, ...queue } = await addToCircuitQueue(
        pool,
        id,
        viewerOf(req),
        selection_id
      );
      return res.status(added ? 201 : 200).json(queue);
    } catch (err) {
      next(err);
    }
  });

  // Staged selections: set aside to draft by hand, never auto-picked. Staging
  // a queued selection moves it out of the queue.
  router.post("/:id/queue/staged", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { selection_id } = parseBody(circuitQueueAddBody, req.body);
      const { added, ...queue } = await stageInCircuitQueue(
        pool,
        id,
        viewerOf(req),
        selection_id
      );
      return res.status(added ? 201 : 200).json(queue);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    "/:id/queue/staged/:selectionId",
    async (req: AuthedRequest, res, next) => {
      try {
        const { id, selectionId } = parseParams(circuitQueueItemParams, req.params);
        return res
          .status(200)
          .json(await unstageFromCircuitQueue(pool, id, viewerOf(req), selectionId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put("/:id/queue", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { selection_ids } = parseBody(circuitQueueOrderBody, req.body);
      return res
        .status(200)
        .json(await reorderCircuitQueue(pool, id, viewerOf(req), selection_ids));
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id/queue/:selectionId", async (req: AuthedRequest, res, next) => {
    try {
      const { id, selectionId } = parseParams(circuitQueueItemParams, req.params);
      return res
        .status(200)
        .json(await removeFromCircuitQueue(pool, id, viewerOf(req), selectionId));
    } catch (err) {
      next(err);
    }
  });

  // Cumulative standings from the scoring ledger, for anyone in the league.
  router.get("/:id/standings", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitStandings(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  // One ceremony's points per member, with the ledger rows behind them.
  router.get(
    "/:id/standings/ceremonies/:ceremonyId",
    async (req: AuthedRequest, res, next) => {
      try {
        const { id, ceremonyId } = parseParams(circuitLeagueCeremonyParams, req.params);
        return res
          .status(200)
          .json(await getCircuitCeremonyBreakdown(pool, id, ceremonyId, viewerOf(req)));
      } catch (err) {
        next(err);
      }
    }
  );

  // Every selection that scored in the season, with its points per member.
  router.get("/:id/standings/contenders", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res
        .status(200)
        .json(await getCircuitScoringContenders(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/candidates", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitCandidates(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  // Rolling priority, chips and the open window, for anyone in the league.
  router.get("/:id/waivers", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitWaivers(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  // Completed waiver runs and their resolved claims, for anyone in the league.
  router.get("/:id/waivers/results", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitWaiverResults(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  // The viewer's own waiver claims in the open window; nobody else's are
  // ever returned. Each write returns the viewer's claims, first choice first.
  router.get("/:id/claims", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      return res.status(200).json(await getCircuitWaiverClaims(pool, id, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/claims", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const body = parseBody(circuitClaimBody, req.body);
      return res.status(201).json(
        await createCircuitWaiverClaim(pool, id, viewerOf(req), {
          selectionId: body.selection_id,
          dropSelectionId: body.drop_selection_id,
          chipId: body.chip_id
        })
      );
    } catch (err) {
      next(err);
    }
  });

  router.put("/:id/claims", async (req: AuthedRequest, res, next) => {
    try {
      const { id } = parseParams(idParam, req.params);
      const { claim_ids } = parseBody(circuitClaimOrderBody, req.body);
      return res
        .status(200)
        .json(await rankCircuitWaiverClaims(pool, id, viewerOf(req), claim_ids));
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id/claims/:claimId", async (req: AuthedRequest, res, next) => {
    try {
      const { id, claimId } = parseParams(circuitClaimParams, req.params);
      const body = parseBody(circuitClaimEditBody, req.body);
      return res.status(200).json(
        await updateCircuitWaiverClaimFor(pool, id, viewerOf(req), claimId, {
          dropSelectionId: body.drop_selection_id,
          chipId: body.chip_id
        })
      );
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id/claims/:claimId", async (req: AuthedRequest, res, next) => {
    try {
      const { id, claimId } = parseParams(circuitClaimParams, req.params);
      return res
        .status(200)
        .json(await withdrawCircuitWaiverClaimFor(pool, id, viewerOf(req), claimId));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
