import { Router } from "express";
import { z } from "zod";
import { createRequireAuth } from "../auth/requireAuth.js";
import { validate } from "../../shared/validate.js";
import { createAccessController } from "./accessController.js";

const accessIdSchema = z
  .object({
    id: z.string().uuid({ message: "Access ID must be a UUID." }),
  })
  .strict();

const patientIdSchema = z
  .object({
    patientId: z.string().uuid({ message: "Patient ID must be a UUID." }),
  })
  .strict();

const grantSchema = z
  .object({
    doctorEmail: z.string().trim().email().max(320),
  })
  .strict();

const patientReadingQuerySchema = z
  .object({
    date: z.string().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

const patientReportQuerySchema = z
  .object({
    date: z.string().optional(),
  })
  .strict();

export function createAccessRoutes({ accessService, authService }) {
  const router = Router();
  const requireAuth = createRequireAuth({ authService });
  const controller = createAccessController({ accessService });

  router.post(
    "/",
    requireAuth,
    validate({ body: grantSchema }),
    controller.grant,
  );
  router.get("/", requireAuth, controller.list);
  router.delete(
    "/:id",
    requireAuth,
    validate({ params: accessIdSchema }),
    controller.revoke,
  );

  const doctorRouter = Router();
  doctorRouter.use(requireAuth);
  doctorRouter.get("/patients", controller.listPatients);
  doctorRouter.get(
    "/patients/:patientId/readings",
    validate({ params: patientIdSchema, query: patientReadingQuerySchema }),
    controller.patientReadings,
  );
  doctorRouter.get(
    "/patients/:patientId/reports",
    validate({ params: patientIdSchema, query: patientReportQuerySchema }),
    controller.patientReport,
  );

  return { accessRoutes: router, doctorRoutes: doctorRouter };
}
