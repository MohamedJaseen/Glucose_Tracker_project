import { Router } from "express";

export function createHealthRoutes({ db }) {
  const router = Router();

  router.get("/health", async (req, res) => {
    try {
      await db.query("SELECT 1");
      return res.status(200).json({ status: "ok" });
    } catch (error) {
      req.log.error({ err: error }, "Health check database query failed");
      return res.status(503).json({
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Service temporarily unavailable.",
        },
      });
    }
  });

  return router;
}
