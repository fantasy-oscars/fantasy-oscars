import type { AuthedRequest } from "../../auth/middleware.js";
import { AppError } from "../../errors.js";
import { SlidingWindowRateLimiter, registerLimiter } from "../../utils/rateLimiter.js";

const globalSearchLimit = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  max: 120
});
registerLimiter(globalSearchLimit);

const userSearchLimit = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  max: 120
});
registerLimiter(userSearchLimit);

export function assertAdminTmdbSearchAllowed(req: AuthedRequest): void {
  const userKey = `user:${String(req.auth?.sub ?? "")}`;
  if (!userSearchLimit.allow(userKey) || !globalSearchLimit.allow("admin-tmdb-search")) {
    throw new AppError("RATE_LIMITED", 429, "Too many requests");
  }
}
