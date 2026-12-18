import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";
import { createHealthRoutes } from "./modules/health/routes.js";
import { originCheck } from "./shared/originCheck.js";
import { errorHandler } from "./shared/errorHandler.js";
import { notFound } from "./shared/notFound.js";

export function createApp({
  db,
  config,
  logger,
  sessionMiddleware,
  authRoutes,
  accessRoutes,
  doctorRoutes,
  readingsRoutes,
  reportsRoutes,
}) {
  const app = express();

  app.use(helmet());
  app.use(
    pinoHttp({
      logger,
      genReqId: () => randomUUID(),
    }),
  );
  app.use(express.json({ limit: "10kb" }));
  app.use(
    "/api",
    rateLimit({
      limit: 100,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Please try again later.",
          },
        });
      },
    }),
  );
  app.use("/api", originCheck(config.appOrigin ?? "http://localhost:5173"));
  if (sessionMiddleware && authRoutes) {
    app.use("/api", sessionMiddleware);
    app.use("/api/auth", authRoutes);
  }
  if (accessRoutes) app.use("/api/access", accessRoutes);
  if (doctorRoutes) app.use("/api/doctor", doctorRoutes);
  if (readingsRoutes) app.use("/api/readings", readingsRoutes);
  if (reportsRoutes) app.use("/api/reports", reportsRoutes);
  app.use("/api", createHealthRoutes({ db }));
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
