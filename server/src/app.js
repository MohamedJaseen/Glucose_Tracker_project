import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";
import { createHealthRoutes } from "./modules/health/routes.js";
import { originCheck } from "./shared/originCheck.js";
import { errorHandler } from "./shared/errorHandler.js";
import { notFound } from "./shared/notFound.js";
import { requireJsonContentType } from "./shared/requireJsonContentType.js";

function rateLimitResponse(_req, res) {
  return res.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests. Please try again later.",
    },
  });
}

export function createApp({
  db,
  config,
  logger,
  sessionMiddleware,
  authRoutes,
  accountRoutes,
  accessRoutes,
  doctorRoutes,
  readingsRoutes,
  reportsRoutes,
}) {
  const app = express();
  app.set("trust proxy", config.trustProxyHops ?? 0);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      referrerPolicy: { policy: "no-referrer" },
      hsts:
        config.nodeEnv === "production"
          ? { maxAge: 31_536_000, includeSubDomains: true }
          : false,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      genReqId: () => randomUUID(),
    }),
  );
  app.use(
    "/api",
    rateLimit({
      windowMs: config.rateLimitWindowMs ?? 15 * 60 * 1000,
      limit: config.apiRateLimitMax ?? 300,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => config.rateLimitEnabled === false,
      handler: rateLimitResponse,
    }),
  );
  app.use("/api", requireJsonContentType);
  app.use(express.json({ limit: "10kb" }));
  app.use("/api", originCheck(config.appOrigin ?? "http://localhost:5173"));
  if (sessionMiddleware && authRoutes) {
    app.use("/api", sessionMiddleware);
    app.use("/api/auth", authRoutes);
  }
  if (accountRoutes) app.use("/api/account", accountRoutes);
  if (accessRoutes) app.use("/api/access", accessRoutes);
  if (doctorRoutes) app.use("/api/doctor", doctorRoutes);
  if (readingsRoutes) app.use("/api/readings", readingsRoutes);
  if (reportsRoutes) app.use("/api/reports", reportsRoutes);
  app.use("/api", createHealthRoutes({ db }));
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
