import express from "express";
import type { NextFunction, Response, Router } from "express";
import type { Pool } from "pg";
import { requireAuth, type AuthedRequest } from "../auth/middleware.js";
import { hasOperatorAccess, hasSuperAdminAccess } from "../auth/roles.js";
import { isMemberOfAnyLeague } from "../data/repositories/leagueRepository.js";
import { AppError } from "../errors.js";
import { getCircuitSelectionOwner } from "../services/circuit/circuitOwnership.js";
import { upsertCircuitSelection } from "../services/circuit/circuitSelections.js";
import {
  getContenderFilmCredits,
  searchContenderFilms
} from "../services/contenderSearch.js";
import { createRateLimitGuard } from "../utils/rateLimitMiddleware.js";
import { SlidingWindowRateLimiter, registerLimiter } from "../utils/rateLimiter.js";
import { parseBody, parseParams, parseQuery } from "../utils/validate.js";
import {
  contenderFilmParam,
  contenderSearchQuery,
  contenderSelectionBody
} from "@fantasy-oscars/shared/schemas";

// Sliding windows per signed-in user and per client IP. The IP window is wider
// so a few players behind one address are not throttled by each other.
export const CONTENDER_RATE_LIMITS = {
  windowMs: 60 * 1000,
  perUser: 30,
  perIp: 120
} as const;

function limitPair() {
  const { windowMs, perUser, perIp } = CONTENDER_RATE_LIMITS;
  const ip = createRateLimitGuard({ windowMs, max: perIp });
  const user = createRateLimitGuard({
    windowMs,
    max: perUser,
    key: (req) => `user:${String((req as AuthedRequest).auth?.sub ?? "")}`
  });
  return { ip: ip.middleware, user: user.middleware };
}

// Player TMDB search for picking contenders, and the selection upsert:
// signed-in users who belong to a league, or operators. An upsert that names
// a season also reports who holds the selection there.
export function createContendersRouter(client: Pool, authSecret: string): Router {
  const router = express.Router();

  const requireContenderAccess = async (
    req: AuthedRequest,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      if (hasOperatorAccess(req.auth)) return next();
      const userId = Number(req.auth?.sub);
      if (await isMemberOfAnyLeague(client, userId)) return next();
      return next(
        new AppError("FORBIDDEN", 403, "Join a league to search for contenders")
      );
    } catch (err) {
      next(err);
    }
  };

  const searchLimits = limitPair();
  router.get(
    "/films/search",
    searchLimits.ip,
    requireAuth(authSecret),
    searchLimits.user,
    requireContenderAccess,
    async (req: AuthedRequest, res, next) => {
      try {
        const { q } = parseQuery(contenderSearchQuery, req.query);
        return res.status(200).json({ results: await searchContenderFilms(q) });
      } catch (err) {
        next(err);
      }
    }
  );

  // Credits served from the database snapshot are not limited; a read that has
  // to call TMDB spends the user's budget, so one player cannot drain the
  // shared upstream limit by walking film ids.
  const creditsUpstreamLimit = new SlidingWindowRateLimiter({
    windowMs: CONTENDER_RATE_LIMITS.windowMs,
    max: CONTENDER_RATE_LIMITS.perUser
  });
  registerLimiter(creditsUpstreamLimit);
  router.get(
    "/films/:tmdbId/credits",
    requireAuth(authSecret),
    requireContenderAccess,
    async (req: AuthedRequest, res, next) => {
      try {
        const { tmdbId } = parseParams(contenderFilmParam, req.params);
        const userKey = `user:${String(req.auth?.sub ?? "")}`;
        const credits = await getContenderFilmCredits(client, tmdbId, {
          beforeUpstream: () => {
            if (!creditsUpstreamLimit.allow(userKey)) {
              throw new AppError("RATE_LIMITED", 429, "Too many requests");
            }
          }
        });
        return res.status(200).json(credits);
      } catch (err) {
        next(err);
      }
    }
  );

  // Upsert only: a selection is never updated (ADR 0005, section 5). A new one
  // syncs the film from TMDB, so it shares the search limits.
  const selectionLimits = limitPair();
  router.post(
    "/selections",
    selectionLimits.ip,
    requireAuth(authSecret),
    selectionLimits.user,
    requireContenderAccess,
    async (req: AuthedRequest, res, next) => {
      try {
        const { circuit_league_id, ...identity } = parseBody(
          contenderSelectionBody,
          req.body
        );
        const { selection, created } = await upsertCircuitSelection(client, identity);
        if (circuit_league_id === undefined) {
          return res.status(created ? 201 : 200).json({ selection });
        }
        const owner = await getCircuitSelectionOwner(
          client,
          circuit_league_id,
          { userId: Number(req.auth?.sub), isSuperAdmin: hasSuperAdminAccess(req.auth) },
          selection.id
        );
        return res.status(created ? 201 : 200).json({ selection, owner });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
