import type { AuthedRequest } from "../../auth/middleware.js";
import { createRateLimitGuard } from "../../utils/rateLimitMiddleware.js";

const globalSearchLimit = createRateLimitGuard({
  windowMs: 60_000,
  max: 120,
  key: () => "admin-tmdb-search"
});

const userSearchLimit = createRateLimitGuard({
  windowMs: 60_000,
  max: 30,
  key: (req) => `user:${String((req as AuthedRequest).auth?.sub ?? "")}`
});

export const adminTmdbSearchRateLimits = [
  globalSearchLimit.middleware,
  userSearchLimit.middleware
];
