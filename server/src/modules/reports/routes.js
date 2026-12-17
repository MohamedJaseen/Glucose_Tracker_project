import { Router } from "express";
import { createRequireAuth } from "../auth/requireAuth.js";
import { createReportController } from "./reportController.js";

export function createReportRoutes({ reportService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const controller = createReportController({ reportService });

  router.get("/", requireAuth, controller.getReport);

  return router;
}
