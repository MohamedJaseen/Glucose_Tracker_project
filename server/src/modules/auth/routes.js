import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { createAuthController } from "./authController.js";
import { createRequireAuth } from "./requireAuth.js";
import { validate } from "../../shared/validate.js";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z
    .string()
    .refine((value) => Buffer.byteLength(value, "utf8") >= 8, {
      message: "Password must be at least 8 bytes.",
    })
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
      message: "Password must be at most 72 bytes.",
    }),
});

const registrationSchema = credentialsSchema.extend({
  name: z.string().trim().min(1).max(100),
});

export function createAuthRoutes({ authService, cookieName, cookieOptions }) {
  const router = Router();
  const controller = createAuthController({
    authService,
    cookieName,
    cookieOptions,
  });
  const requireAuth = createRequireAuth({ authService });
  const createAuthRateLimit = () =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, res) =>
        res.status(429).json({
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Please try again later.",
          },
        }),
    });

  router.post(
    "/register",
    createAuthRateLimit(),
    validate({ body: registrationSchema }),
    controller.register,
  );
  router.post(
    "/login",
    createAuthRateLimit(),
    validate({ body: credentialsSchema }),
    controller.login,
  );
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);

  return router;
}
