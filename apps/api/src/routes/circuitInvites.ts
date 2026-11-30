import express from "express";
import type { Router } from "express";
import type { Pool } from "pg";
import { inviteIdParam, inviteTokenParam } from "@fantasy-oscars/shared/schemas";
import { requireAuth, type AuthedRequest } from "../auth/middleware.js";
import { hasSuperAdminAccess } from "../auth/roles.js";
import type { Viewer } from "../services/circuit/circuitLeagues.js";
import {
  acceptCircuitInviteByToken,
  acceptCircuitUserInvite,
  declineCircuitInviteByToken,
  declineCircuitUserInvite,
  listCircuitInbox
} from "../services/circuit/circuitInvites.js";
import { createRateLimitGuard } from "../utils/rateLimitMiddleware.js";
import { parseParams } from "../utils/validate.js";

// The invitee's side of full-season invites: the inbox, and answering an
// invite by id (inbox) or by token (invite link). The commissioner's side is
// under /circuit-leagues/:id/invites.
export function createCircuitInvitesRouter(pool: Pool, authSecret: string): Router {
  const router = express.Router();
  router.use(requireAuth(authSecret));

  const claimLimiter = createRateLimitGuard({
    windowMs: 60_000,
    max: 10,
    key: (req) => req.ip ?? "unknown"
  });

  const viewerOf = (req: AuthedRequest): Viewer => ({
    userId: Number(req.auth?.sub),
    isSuperAdmin: hasSuperAdminAccess(req.auth)
  });

  router.get("/inbox", async (req: AuthedRequest, res, next) => {
    try {
      return res.status(200).json(await listCircuitInbox(pool, viewerOf(req)));
    } catch (err) {
      next(err);
    }
  });

  const byToken = [
    ["/token/:token/accept", acceptCircuitInviteByToken],
    ["/token/:token/decline", declineCircuitInviteByToken]
  ] as const;
  for (const [path, action] of byToken) {
    router.post(path, claimLimiter.middleware, async (req: AuthedRequest, res, next) => {
      try {
        const { token } = parseParams(inviteTokenParam, req.params);
        return res.status(200).json(await action(pool, token, viewerOf(req)));
      } catch (err) {
        next(err);
      }
    });
  }

  const byId = [
    ["/:inviteId/accept", acceptCircuitUserInvite],
    ["/:inviteId/decline", declineCircuitUserInvite]
  ] as const;
  for (const [path, action] of byId) {
    router.post(path, claimLimiter.middleware, async (req: AuthedRequest, res, next) => {
      try {
        const { inviteId } = parseParams(inviteIdParam, req.params);
        return res.status(200).json(await action(pool, inviteId, viewerOf(req)));
      } catch (err) {
        next(err);
      }
    });
  }

  return router;
}
