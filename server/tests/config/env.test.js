import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/config/env.js";

const validEnvironment = {
  NODE_ENV: "test",
  DATABASE_URL: "postgres://user:pass@localhost:5432/sweety",
  TEST_DATABASE_URL: "postgres://user:pass@localhost:5432/sweety_test",
  SESSION_SECRET: "test-session-secret-at-least-thirty-two-characters",
};

describe("parseEnv", () => {
  it("rejects a missing or short production session secret without exposing values", () => {
    for (const secret of [undefined, "short-private-value"]) {
      expect(() =>
        parseEnv({
          ...validEnvironment,
          NODE_ENV: "production",
          SESSION_SECRET: secret,
        }),
      ).toThrow(/SESSION_SECRET/);

      try {
        parseEnv({
          ...validEnvironment,
          NODE_ENV: "production",
          SESSION_SECRET: secret,
        });
      } catch (error) {
        expect(error.message).not.toContain("short-private-value");
      }
    }
  });

  it("rejects a bad database URL without including the value", () => {
    expect(() =>
      parseEnv({
        ...validEnvironment,
        DATABASE_URL: "not-a-database-url-secret",
      }),
    ).toThrow(/DATABASE_URL/);
    try {
      parseEnv({
        ...validEnvironment,
        DATABASE_URL: "not-a-database-url-secret",
      });
    } catch (error) {
      expect(error.message).not.toContain("not-a-database-url-secret");
    }
  });
});
