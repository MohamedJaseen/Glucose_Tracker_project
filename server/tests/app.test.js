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

  it("sets the explicit CSP and no-referrer policy without HSTS in test mode", async () => {
    const app = createApp({
      db: { query: vi.fn().mockResolvedValue({ rows: [{ "?column?": 1 }] }) },
      config: { nodeEnv: "test", rateLimitEnabled: false },
      logger: createLogger({ level: "silent" }),
    });
    const response = await request(app).get("/api/health");

    expect(response.headers["content-security-policy"]).toBe(
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';frame-ancestors 'none';object-src 'none'",
    );
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
    expect(response.headers["strict-transport-security"]).toBeUndefined();
  });

  it("rejects state-changing API requests without a JSON content type", async () => {
    const response = await request(buildApp(vi.fn())).post("/api/anything");

    expect(response.status).toBe(415);
    expect(response.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("accepts an empty JSON DELETE and returns the ordinary not-found envelope", async () => {
    const response = await request(buildApp(vi.fn()))
      .delete("/api/anything")
      .set("Content-Type", "application/json")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
