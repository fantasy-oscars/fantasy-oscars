import type express from "express";
import type { Router } from "express";
import type { Pool } from "pg";
import type { AuthedRequest } from "../../auth/middleware.js";
import type { DbClient } from "../../data/db.js";
import { adminFilmIdParam } from "@fantasy-oscars/shared/schemas";
import { parseParams } from "../../utils/validate.js";
import { getAdminFilmCredits } from "../../services/tmdbFilmCache.js";

export function registerAdminFilmsCreditsRoute(args: {
  router: Router;
  client: DbClient;
}): void {
  const { router, client } = args;

  router.get(
    "/films/:id/credits",
    async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      try {
        const { id } = parseParams(adminFilmIdParam, req.params);
        return res.status(200).json(await getAdminFilmCredits(client as Pool, id));
      } catch (err) {
        next(err);
      }
    }
  );
}
