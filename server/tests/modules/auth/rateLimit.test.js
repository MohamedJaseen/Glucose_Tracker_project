import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../../src/app.js";
import { createAuthRoutes } from "../../../src/modules/auth/routes.js";
import { UnauthorizedError } from "../../../src/shared/errors.js";
import { createLogger } from "../../../src/shared/logger.js";

describe("authentication rate limiting", () => {
  it("returns the standard RATE_LIMITED envelope after the configured login limit", async () => {
    const config = {
      appOrigin: "http://localhost:5173",
      nodeEnv: "test",
      rateLimitEnabled: true,
      rateLimitWindowMs: 60_000,
      apiRateLimitMax: 20,
      authRateLimitMax: 1,
    };
    const authRoutes = createAuthRoutes({
      authService: {
        async login() {
          throw new UnauthorizedError("Invalid email or password.");
        },
      },
      cookieName: "sweety.sid",
      cookieOptions: {},
      config,
    });
    const app = createApp({
      db: { query: async () => ({ rows: [] }) },
      config,
      logger: createLogger({ level: "silent" }),
      sessionMiddleware: (_req, _res, next) => next(),
      authRoutes,
    });

    const login = () =>
      request(app)
        .post("/api/auth/login")
        .set("Origin", config.appOrigin)
        .send({ email: "patient@example.com", password: "passphrase" });

    expect((await login()).status).toBe(401);
    const limited = await login();
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please try again later.",
      },
    });
  });
});
