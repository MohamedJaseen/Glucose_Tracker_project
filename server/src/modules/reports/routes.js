import { Router } from "express";
import { z } from "zod";
import { createRequireAuth } from "../auth/requireAuth.js";
import { createReportController } from "./reportController.js";
import { validate } from "../../shared/validate.js";
import { requireAccess } from "../access/accessPolicy.js";

const trendQuerySchema = z
  .object({
    month: z.string().optional(),
  })
  .strict();

export function createReportRoutes({ reportService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const canReadReports = requireAccess("readOwnReports");
  const controller = createReportController({ reportService });

  router.get(
    "/trend",
    requireAuth,
    canReadReports,
    validate({ query: trendQuerySchema }),
    controller.getTrend,
  );
  router.get("/", requireAuth, canReadReports, controller.getReport);

  return router;
}
