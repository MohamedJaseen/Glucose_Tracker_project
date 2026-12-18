import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createClock } from "../../src/infra/clock.js";
import { createPasswordHasher } from "../../src/modules/auth/passwordHasher.js";
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from "../../scripts/seed.js";
import { testApp, truncate } from "../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!hasTestDatabase)("Demo seed (PostgreSQL)", () => {
  let container;
  const clock = createClock({
    timezone: "Asia/Kolkata",
    now: () => new Date("2026-10-15T12:00:00.000Z"),
  });

  beforeAll(() => {
    container = testApp();
  });

  beforeEach(async () => {
    await truncate(container.db, [
      "audit_logs",
      "session",
      "readings",
      "users",
    ]);
  });

  afterAll(async () => {
    await container?.close();
  });

  it("seeds a documented demo account and reruns without duplicate readings", async () => {
    const passwordHasher = createPasswordHasher({ cost: 4 });
    const firstSeed = await seedDemo({
      db: container.db,
      clock,
      passwordHasher,
    });
    const { rows: firstCounts } = await container.db.query(
      `WITH daily_counts AS (
         SELECT reading_date, count(*) AS reading_count
         FROM readings
         WHERE user_id = $1
         GROUP BY reading_date
       )
       SELECT sum(reading_count)::int AS readings,
              count(*)::int AS days,
              count(*) FILTER (
                WHERE reading_date BETWEEN $2 AND $3
              )::int AS previous_month_days,
              count(*) FILTER (WHERE reading_count < 4)::int AS partial_days
       FROM daily_counts`,
      [
        firstSeed.userId,
        firstSeed.previousMonth.from,
        firstSeed.previousMonth.to,
      ],
    );
    const { rows: firstUser } = await container.db.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [firstSeed.userId],
    );

    await seedDemo({ db: container.db, clock, passwordHasher });
    const { rows: secondCounts } = await container.db.query(
      `WITH daily_counts AS (
         SELECT reading_date, count(*) AS reading_count
         FROM readings
         WHERE user_id = $1
         GROUP BY reading_date
       )
       SELECT sum(reading_count)::int AS readings,
              count(*)::int AS days,
              count(*) FILTER (
                WHERE reading_date BETWEEN $2 AND $3
              )::int AS previous_month_days,
              count(*) FILTER (WHERE reading_count < 4)::int AS partial_days
       FROM daily_counts`,
      [
        firstSeed.userId,
        firstSeed.previousMonth.from,
        firstSeed.previousMonth.to,
      ],
    );
    const { rows: users } = await container.db.query(
      "SELECT email, password_hash FROM users WHERE id = $1",
      [firstSeed.userId],
    );

    expect(users[0].email).toBe(DEMO_EMAIL);
    expect(
      await passwordHasher.compare(DEMO_PASSWORD, users[0].password_hash),
    ).toBe(true);
    expect(users[0].password_hash).toBe(firstUser[0].password_hash);
    expect(firstCounts[0].days).toBeGreaterThanOrEqual(30);
    expect(firstCounts[0].previous_month_days).toBe(30);
    expect(firstCounts[0].partial_days).toBeGreaterThan(0);
    expect(secondCounts[0]).toEqual(firstCounts[0]);
  });
});
