import { Router } from "express";
import { z } from "zod";
import { createRequireAuth } from "../auth/requireAuth.js";
import { createReportController } from "./reportController.js";
import { validate } from "../../shared/validate.js";

const trendQuerySchema = z.object({
  month: z.string().optional(),
});

export function createReportRoutes({ reportService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const controller = createReportController({ reportService });

  router.get(
    "/trend",
    requireAuth,
    validate({ query: trendQuerySchema }),
    controller.getTrend,
  );
  router.get("/", requireAuth, controller.getReport);

  return router;
}
