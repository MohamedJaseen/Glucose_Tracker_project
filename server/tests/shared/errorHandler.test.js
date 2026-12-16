import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../src/shared/errors.js";
import { errorHandler } from "../../src/shared/errorHandler.js";

function createErrorApp() {
  const app = express();
  const logger = { error: vi.fn() };
  app.use((req, _res, next) => {
    req.log = logger;
    next();
  });
  app.get("/test/app-error", (_req, _res, next) =>
    next(new AppError(409, "CONFLICT", "Already exists.", "name")),
  );
  app.get("/test/unexpected", (_req, _res, next) =>
    next(new Error("private SQL and stack detail")),
  );
  app.use(errorHandler);
  return { app, logger };
}

describe("errorHandler", () => {
  it("maps AppError status and envelope", async () => {
    const { app } = createErrorApp();
    const response = await request(app).get("/test/app-error");

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: "CONFLICT", message: "Already exists.", field: "name" },
    });
  });

  it("returns a generic 500 and logs unexpected details server-side", async () => {
    const { app, logger } = createErrorApp();
    const response = await request(app).get("/test/unexpected");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Something went wrong.",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("private SQL");
    expect(logger.error).toHaveBeenCalledWith(
      {
        err: expect.objectContaining({
          message: "private SQL and stack detail",
        }),
      },
      "Unhandled request error",
    );
  });
});
