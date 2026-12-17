import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createContainer } from "../../../src/container.js";

const container = createContainer({
  databaseUrl: "postgres://sweety:sweety@127.0.0.1:1/sweety_test",
  sessionSecret: "test-session-secret-at-least-thirty-two-characters",
  appOrigin: "http://localhost:5173",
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
});
