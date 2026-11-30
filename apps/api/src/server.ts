import express from "express";
import type { Express } from "express";
import type { Pool } from "pg";
import crypto from "crypto";
import helmet from "helmet";
import { createHealthRouter } from "./routes/health.js";
import { createAuthRouter } from "./routes/auth.js";
import { createDraftsRouter } from "./routes/drafts.js";
import { createLeaguesRouter } from "./routes/leagues.js";
import { createSeasonsRouter } from "./routes/seasons.js";
import { createAdminRouter } from "./routes/admin.js";
import { createCeremonyRouter } from "./routes/ceremony.js";
import { createCeremoniesRouter } from "./routes/ceremonies.js";
import { createContentRouter } from "./routes/content.js";
import { createCircuitsRouter } from "./routes/circuits.js";
import { createCircuitLeaguesRouter } from "./routes/circuitLeagues.js";
import { createCircuitDraftsRouter } from "./routes/circuitDrafts.js";
import { createCircuitInvitesRouter } from "./routes/circuitInvites.js";
import { createContendersRouter } from "./routes/contenders.js";
import { createDraftPlansRouter } from "./routes/draftPlans.js";
import { requireAdmin, requireAuth } from "./auth/middleware.js";
import { createPool } from "./data/db.js";
import { AppError, errorBody } from "./errors.js";
import { buildRequestLog, deriveDraftContext, log } from "./logger.js";
import { loadConfig } from "./config/env.js";
import { captureServerError } from "./observability/sentry.js";
import { createMailer, type Mailer } from "./services/mail/mailer.js";

function isTestRuntime(): boolean {
  return (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST === "true" ||
    typeof process.env.VITEST_WORKER_ID === "string"
  );
}

function sanitizeBody(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeBody(item));
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).map(([key, val]) => {
      const lower = key.toLowerCase();
      if (
        lower.includes("password") ||
        lower.includes("token") ||
        lower.includes("secret")
      ) {
        return [key, "[REDACTED]"];
      }
      return [key, sanitizeBody(val)];
    });
    return Object.fromEntries(entries);
  }
  return value;
}

export function createServer(deps?: { db?: Pool; mailer?: Mailer }): Express {
  const app = express();
  const config = loadConfig();
  const pool = deps?.db ?? createPool(process.env.DATABASE_URL ?? "");
  const mailer =
    deps?.mailer ?? createMailer(config.mail, process.env.NODE_ENV === "production");
  // Behind a reverse proxy (Render) req.ip must come from X-Forwarded-For, otherwise
  // every client shares the proxy's address for rate limiting.
  app.set("trust proxy", config.trustProxy);
  app.use(helmet());
  app.use(express.json());
  app.locals.db = pool;

  // Attach a request id early for log correlation and user-facing debugging.
  app.use((_req, res, next) => {
    const requestId = crypto.randomUUID();
    res.locals.request_id = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
  });

  // Minimal CORS for local dev and web preview
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const isAllowed = origin ? config.corsAllowedOrigins.includes(origin) : false;

    if (isAllowed && origin) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header("Access-Control-Allow-Credentials", "true");
      res.header(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With"
      );
      res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    }
    res.header("Vary", "Origin");

    if (req.method === "OPTIONS") {
      res.sendStatus(200);
      return;
    }
    next();
  });

  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const sanitizedBody = sanitizeBody(req.body);
      log(
        buildRequestLog({
          method: req.method,
          path: req.originalUrl ?? req.url,
          status: res.statusCode,
          duration_ms: Date.now() - start,
          request_id: res.locals.request_id as string | undefined,
          body: sanitizedBody
        })
      );
    });
    next();
  });

  app.use("/health", createHealthRouter(pool));
  app.use(
    "/auth",
    createAuthRouter(pool, {
      authSecret: config.authSecret,
      corsAllowedOrigins: config.corsAllowedOrigins,
      mailer,
      webBaseUrl: config.webBaseUrl
    })
  );
  app.use("/leagues", createLeaguesRouter(pool, config.authSecret));
  app.use("/seasons", createSeasonsRouter(pool, config.authSecret));
  app.use("/drafts", createDraftsRouter(pool, config.authSecret));
  app.use("/draft-plans", createDraftPlansRouter(pool, config.authSecret));
  app.use("/ceremony", createCeremonyRouter(pool));
  app.use("/ceremonies", createCeremoniesRouter(pool));
  app.use("/content", createContentRouter(pool));
  app.use("/circuits", createCircuitsRouter(pool));
  app.use("/circuit-leagues", createCircuitLeaguesRouter(pool, config.authSecret));
  app.use("/circuit-drafts", createCircuitDraftsRouter(pool, config.authSecret));
  app.use("/circuit-invites", createCircuitInvitesRouter(pool, config.authSecret));
  app.use("/contenders", createContendersRouter(pool, config.authSecret));
  app.use(
    "/admin",
    requireAuth(config.authSecret),
    requireAdmin(),
    createAdminRouter(pool)
  );
  app.get("/", (_req, res) => {
    res.json({ ok: true, service: "api", status: "healthy" });
  });
  app.use((_req, res) => {
    const requestId = res.locals.request_id as string | undefined;
    res
      .status(404)
      .json(errorBody(new AppError("NOT_FOUND", 404, "Not found"), { requestId }));
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      void _next;
      const appErr = err instanceof AppError ? err : undefined;
      const status = appErr?.status ?? 500;
      const message = appErr?.message ?? (err as Error)?.message ?? "Unexpected error";
      const sanitizedBody = sanitizeBody(_req.body);
      const context = deriveDraftContext(sanitizedBody);
      const requestId = res.locals.request_id as string | undefined;
      // 4xx are client errors (expected sometimes); 5xx are server errors.
      const level = status >= 500 ? "error" : "info";
      log({
        level,
        msg: "request_error",
        method: _req.method,
        path: _req.originalUrl ?? _req.url,
        status,
        code: appErr?.code ?? "INTERNAL_ERROR",
        request_id: requestId,
        error: message,
        error_name: err instanceof Error ? err.name : undefined,
        error_stack:
          (status >= 500 && !isTestRuntime()) || process.env.LOG_STACK === "1"
            ? err instanceof Error
              ? err.stack
              : undefined
            : undefined,
        ...context
      });
      if (status >= 500) captureServerError(err, requestId);
      res.status(status).json(errorBody(appErr ?? (err as Error), { requestId }));
    }
  );
  return app;
}
