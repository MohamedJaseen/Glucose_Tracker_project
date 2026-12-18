import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { createAccountController } from "./accountController.js";
import { createRequireAuth } from "../auth/requireAuth.js";
import { validate } from "../../shared/validate.js";

const deleteAccountSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1)
      .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
        message: "Password must be at most 72 bytes.",
      }),
  })
  .strict();

function rateLimited(_req, res) {
  return res.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests. Please try again later.",
    },
  });
}

export function createAccountRoutes({
  accountService,
  authService,
  cookieName,
  cookieOptions,
  config = {},
}) {
  const router = Router();
  const controller = createAccountController({
    accountService,
    cookieName,
    cookieOptions,
  });
  const requireAuth = createRequireAuth({ authService });
  const limiter = rateLimit({
    windowMs: config.rateLimitWindowMs ?? 15 * 60 * 1000,
    limit: config.accountRateLimitMax ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.rateLimitEnabled === false,
    handler: rateLimited,
  });

  router.get("/export", limiter, requireAuth, controller.exportData);
  router.delete(
    "/",
    limiter,
    requireAuth,
    validate({ body: deleteAccountSchema }),
    controller.deleteAccount,
  );
  return router;
}
