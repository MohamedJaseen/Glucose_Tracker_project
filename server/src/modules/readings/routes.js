import { Router } from "express";
import { z } from "zod";
import { createRequireAuth } from "../auth/requireAuth.js";
import { validate } from "../../shared/validate.js";
import { createReadingController } from "./readingController.js";

const readingIdSchema = z.object({
  id: z.string().uuid({ message: "Reading ID must be a UUID." }),
});

const readingListQuerySchema = z.object({
  date: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export function createReadingRoutes({ readingService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const controller = createReadingController({ readingService });

  router.post("/", requireAuth, controller.create);
  router.get(
    "/",
    requireAuth,
    validate({ query: readingListQuerySchema }),
    controller.list,
  );
  router.put(
    "/:id",
    requireAuth,
    validate({ params: readingIdSchema }),
    controller.update,
  );
  router.delete(
    "/:id",
    requireAuth,
    validate({ params: readingIdSchema }),
    controller.delete,
  );

  return router;
}
