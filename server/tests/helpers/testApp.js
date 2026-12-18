import { createContainer } from "../../src/container.js";

export function testApp({ config = {} } = {}) {
  return createContainer({
    databaseUrl: process.env.TEST_DATABASE_URL,
    testDatabaseUrl: process.env.TEST_DATABASE_URL,
    sessionSecret:
      process.env.SESSION_SECRET ??
      "test-session-secret-at-least-thirty-two-characters",
    appOrigin: process.env.APP_ORIGIN ?? "http://localhost:5173",
    appTimezone: process.env.APP_TIMEZONE ?? "Asia/Kolkata",
    nodeEnv: "test",
    bcryptCost: Number(process.env.BCRYPT_COST ?? 4),
    logLevel: "silent",
    rateLimitEnabled: false,
    rateLimitWindowMs: 15 * 60 * 1000,
    apiRateLimitMax: 300,
    authRateLimitMax: 10,
    accountRateLimitMax: 20,
    ...config,
  });
}

export async function truncate(db, tables) {
  if (tables.length === 0) return;
  const identifiers = tables
    .map((table) => `"${table.replaceAll('"', '""')}"`)
    .join(", ");
  await db.query(`TRUNCATE TABLE ${identifiers} RESTART IDENTITY CASCADE`);
}
