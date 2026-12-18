import { z } from "zod";

const databaseUrl = z.string().refine(
  (value) => {
    try {
      return ["postgres:", "postgresql:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  },
  { message: "must be a valid PostgreSQL connection URL" },
);

const redisUrl = z.string().refine(
  (value) => {
    try {
      return ["redis:", "rediss:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  },
  { message: "must be a valid Redis connection URL" },
);

const positiveInteger = (fallback) =>
  z.coerce.number().int().min(1).default(fallback);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: databaseUrl,
    TEST_DATABASE_URL: databaseUrl,
    SESSION_SECRET: z.string().min(1),
    REDIS_URL: redisUrl.optional(),
    REPORT_CACHE_TTL_SECONDS: z.coerce.number().int().min(1).default(300),
    RATE_LIMIT_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    RATE_LIMIT_WINDOW_MS: positiveInteger(15 * 60 * 1000),
    API_RATE_LIMIT_MAX: positiveInteger(300),
    AUTH_RATE_LIMIT_MAX: positiveInteger(10),
    ACCOUNT_RATE_LIMIT_MAX: positiveInteger(20),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    APP_ORIGIN: z.string().url().optional(),
    APP_TIMEZONE: z.string().default("Asia/Kolkata"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    BCRYPT_COST: z.coerce.number().int().min(4).max(31).default(12),
  })
  .superRefine((config, context) => {
    if (
      config.NODE_ENV === "production" &&
      (config.SESSION_SECRET ?? "").length < 32
    ) {
      context.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "must be at least 32 characters in production",
      });
    }

    if (config.NODE_ENV === "production" && !config.APP_ORIGIN) {
      context.addIssue({
        code: "custom",
        path: ["APP_ORIGIN"],
        message: "is required in production",
      });
    }

    try {
      new Intl.DateTimeFormat("en", { timeZone: config.APP_TIMEZONE });
    } catch {
      context.addIssue({
        code: "custom",
        path: ["APP_TIMEZONE"],
        message: "must be a valid timezone",
      });
    }
  });

export function parseEnv(environment) {
  const result = envSchema.safeParse(environment);

  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");
    throw new Error(`Invalid environment configuration: ${fields}`);
  }

  return {
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    databaseUrl: result.data.DATABASE_URL,
    testDatabaseUrl: result.data.TEST_DATABASE_URL,
    sessionSecret: result.data.SESSION_SECRET,
    redisUrl: result.data.REDIS_URL,
    reportCacheTtlSeconds: result.data.REPORT_CACHE_TTL_SECONDS,
    rateLimitEnabled: result.data.RATE_LIMIT_ENABLED,
    rateLimitWindowMs: result.data.RATE_LIMIT_WINDOW_MS,
    apiRateLimitMax: result.data.API_RATE_LIMIT_MAX,
    authRateLimitMax: result.data.AUTH_RATE_LIMIT_MAX,
    accountRateLimitMax: result.data.ACCOUNT_RATE_LIMIT_MAX,
    trustProxyHops: result.data.TRUST_PROXY_HOPS,
    appOrigin: result.data.APP_ORIGIN ?? "http://localhost:5173",
    appTimezone: result.data.APP_TIMEZONE,
    logLevel: result.data.LOG_LEVEL,
    bcryptCost: result.data.BCRYPT_COST,
  };
}

export function loadEnv() {
  return parseEnv(process.env);
}
