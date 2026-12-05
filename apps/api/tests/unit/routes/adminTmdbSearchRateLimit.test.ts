import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../../../src/errors.js";
import { adminTmdbSearchRateLimits } from "../../../src/routes/admin/tmdbSearchRateLimit.js";
import { resetAllRateLimiters } from "../../../src/utils/rateLimiter.js";

function runSearchLimits(userId: string): unknown {
  const req = {
    auth: { sub: userId },
    ip: "203.0.113.1"
  } as unknown as Request;
  const res = {} as Response;
  let error: unknown;
  const next: NextFunction = (err?: unknown) => {
    error = err;
  };

  for (const limit of adminTmdbSearchRateLimits) {
    limit(req, res, next);
    if (error) break;
  }

  return error;
}

describe("admin TMDB search rate limits", () => {
  beforeEach(() => {
    resetAllRateLimiters();
  });

  it("shares a per-user limit across film and person searches", () => {
    for (let i = 0; i < 30; i += 1) {
      expect(runSearchLimits("admin-1")).toBeUndefined();
    }

    const limited = runSearchLimits("admin-1");
    expect(limited).toBeInstanceOf(AppError);
    expect((limited as AppError).status).toBe(429);
    expect(runSearchLimits("admin-2")).toBeUndefined();
  });
});
