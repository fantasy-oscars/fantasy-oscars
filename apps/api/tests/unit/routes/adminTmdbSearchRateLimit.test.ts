import type { Request } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import type { AuthedRequest } from "../../../src/auth/middleware.js";
import { AppError } from "../../../src/errors.js";
import { assertAdminTmdbSearchAllowed } from "../../../src/routes/admin/tmdbSearchRateLimit.js";
import { resetAllRateLimiters } from "../../../src/utils/rateLimiter.js";

function runSearchLimits(userId: string): unknown {
  const req = {
    auth: { sub: userId },
    ip: "203.0.113.1"
  } as unknown as Request & AuthedRequest;
  try {
    assertAdminTmdbSearchAllowed(req);
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("admin TMDB search rate limits", () => {
  beforeEach(() => {
    resetAllRateLimiters();
  });

  it("allows 120 searches before enforcing the shared global limit", () => {
    for (let i = 0; i < 120; i += 1) {
      expect(runSearchLimits("admin-1")).toBeUndefined();
    }

    const limited = runSearchLimits("admin-1");
    expect(limited).toBeInstanceOf(AppError);
    expect((limited as AppError).status).toBe(429);
    expect(runSearchLimits("admin-2")).toBeInstanceOf(AppError);
  });
});
