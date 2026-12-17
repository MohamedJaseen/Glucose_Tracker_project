import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createContainer } from "../../../src/container.js";

const container = createContainer({
  databaseUrl: "postgres://sweety:sweety@127.0.0.1:1/sweety_test",
  sessionSecret: "test-session-secret-at-least-thirty-two-characters",
  appOrigin: "http://localhost:5173",
  appTimezone: "Asia/Kolkata",
  nodeEnv: "test",
  bcryptCost: 4,
  logLevel: "silent",
});

afterAll(async () => {
  await container.close();
});

describe("requireAuth", () => {
  it("returns 401 for a protected route without a session", async () => {
    const response = await request(container.app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication for reading endpoints too", async () => {
    const response = await request(container.app)
      .post("/api/readings")
      .set("Origin", "http://localhost:5173")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("requires authentication for reports", async () => {
    const response = await request(container.app).get("/api/reports");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });
});
