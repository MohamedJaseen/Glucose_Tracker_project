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

  it("parses optional Redis cache configuration and its default TTL", () => {
    expect(parseEnv(validEnvironment)).toMatchObject({
      reportCacheTtlSeconds: 300,
      redisUrl: undefined,
      rateLimitEnabled: true,
      rateLimitWindowMs: 900000,
      apiRateLimitMax: 300,
      authRateLimitMax: 10,
      accountRateLimitMax: 20,
      trustProxyHops: 0,
    });

    expect(
      parseEnv({
        ...validEnvironment,
        REDIS_URL: "redis://cache:6379",
        REPORT_CACHE_TTL_SECONDS: "120",
      }),
    ).toMatchObject({
      redisUrl: "redis://cache:6379",
      reportCacheTtlSeconds: 120,
    });
  });

  it("rejects invalid Redis URLs and cache TTL values", () => {
    expect(() =>
      parseEnv({
        ...validEnvironment,
        REDIS_URL: "postgres://localhost/cache",
      }),
    ).toThrow(/REDIS_URL/);
    expect(() =>
      parseEnv({ ...validEnvironment, REPORT_CACHE_TTL_SECONDS: "0" }),
    ).toThrow(/REPORT_CACHE_TTL_SECONDS/);
  });

  it("parses configurable rate limits and rejects non-positive limits", () => {
    expect(
      parseEnv({
        ...validEnvironment,
        RATE_LIMIT_ENABLED: "false",
        RATE_LIMIT_WINDOW_MS: "60000",
        API_RATE_LIMIT_MAX: "123",
        AUTH_RATE_LIMIT_MAX: "4",
        ACCOUNT_RATE_LIMIT_MAX: "8",
        TRUST_PROXY_HOPS: "1",
      }),
    ).toMatchObject({
      rateLimitEnabled: false,
      rateLimitWindowMs: 60000,
      apiRateLimitMax: 123,
      authRateLimitMax: 4,
      accountRateLimitMax: 8,
      trustProxyHops: 1,
    });
    expect(() =>
      parseEnv({ ...validEnvironment, AUTH_RATE_LIMIT_MAX: "0" }),
    ).toThrow(/AUTH_RATE_LIMIT_MAX/);
  });
});
