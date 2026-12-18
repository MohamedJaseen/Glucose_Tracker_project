import { Router } from "express";
import { z } from "zod";
import { createRequireAuth } from "../auth/requireAuth.js";
import { validate } from "../../shared/validate.js";
import { createReadingController } from "./readingController.js";
import { requireAccess } from "../access/accessPolicy.js";

const readingIdSchema = z
  .object({
    id: z.string().uuid({ message: "Reading ID must be a UUID." }),
  })
  .strict();

const readingListQuerySchema = z
  .object({
    date: z.string().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

const readingBodySchema = z
  .object({
    reading_date: z.unknown(),
    slot: z.unknown(),
    value: z.unknown(),
  })
  .strict();

export function createReadingRoutes({ readingService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const canRead = requireAccess("readOwnReadings");
  const canWrite = requireAccess("writeOwnReadings");
  const controller = createReadingController({ readingService });

  router.post(
    "/",
    requireAuth,
    canWrite,
    validate({ body: readingBodySchema }),
    controller.create,
  );
  router.get(
    "/",
    requireAuth,
    canRead,
    validate({ query: readingListQuerySchema }),
    controller.list,
  );
  router.put(
    "/:id",
    requireAuth,
    canWrite,
    validate({ params: readingIdSchema }),
    validate({ body: readingBodySchema }),
    controller.update,
  );
  router.delete(
    "/:id",
    requireAuth,
    canWrite,
    validate({ params: readingIdSchema }),
    controller.delete,
  );

  return router;
}
