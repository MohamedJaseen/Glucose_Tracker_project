import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { createLogger } from "../src/shared/logger.js";

function buildApp(query) {
  return createApp({
    db: { query },
    config: {},
    logger: createLogger({ level: "silent" }),
  });
}

describe("GET /api/health", () => {
  it("returns ok after a successful database query", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ "?column?": 1 }] });
    const response = await request(buildApp(query)).get("/api/health");

    expect(query).toHaveBeenCalledWith("SELECT 1");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns a generic 503 when the database query fails", async () => {
    const query = vi
      .fn()
      .mockRejectedValue(new Error("private database details"));
    const response = await request(buildApp(query)).get("/api/health");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Service temporarily unavailable.",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain(
      "private database details",
    );
  });
});
