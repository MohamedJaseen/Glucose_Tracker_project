import "dotenv/config";
import { pathToFileURL } from "node:url";
import { previousMonth } from "../src/domain/dateRanges.js";
import { createClock } from "../src/infra/clock.js";
import { createDb } from "../src/infra/db.js";
import { createPasswordHasher } from "../src/modules/auth/passwordHasher.js";
import { loadEnv } from "../src/config/env.js";

export const DEMO_EMAIL = "demo@sweety.test";
export const DEMO_PASSWORD = "SweetyDemo2026!";

export async function seedDemo({ db, clock, passwordHasher }) {
  const today = clock.today();
  const lastMonth = previousMonth(today);

  return db.withTransaction(async (tx) => {
    const existing = await tx.query(
      "SELECT id, password_hash FROM users WHERE email = $1",
      [DEMO_EMAIL],
    );
    let userId = existing.rows[0]?.id;
    let passwordHash = existing.rows[0]?.password_hash;

    if (!userId) {
      passwordHash = await passwordHasher.hash(DEMO_PASSWORD);
      const inserted = await tx.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'patient')
         ON CONFLICT (email) DO NOTHING
         RETURNING id`,
        ["Demo Patient", DEMO_EMAIL, passwordHash],
      );
      userId = inserted.rows[0]?.id;

      if (!userId) {
        const concurrentInsert = await tx.query(
          "SELECT id, password_hash FROM users WHERE email = $1",
          [DEMO_EMAIL],
        );
        userId = concurrentInsert.rows[0]?.id;
        passwordHash = concurrentInsert.rows[0]?.password_hash;
      }
    }

    if (!userId) throw new Error("Unable to create the demo user.");

    if (!(await passwordHasher.compare(DEMO_PASSWORD, passwordHash))) {
      passwordHash = await passwordHasher.hash(DEMO_PASSWORD);
    }
    await tx.query(
      `UPDATE users
       SET name = $1, password_hash = $2, role = 'patient'
       WHERE id = $3
         AND (
           name IS DISTINCT FROM $1
           OR password_hash IS DISTINCT FROM $2
           OR role IS DISTINCT FROM 'patient'
         )`,
      ["Demo Patient", passwordHash, userId],
    );

    await tx.query(
      `DELETE FROM readings
       WHERE user_id = $1 AND (reading_date < $2 OR reading_date > $3)`,
      [userId, lastMonth.from, today],
    );

    await tx.query(
      `WITH reading_days AS (
         SELECT generate_series(
           $2::date::timestamp,
           $3::date::timestamp,
           interval '1 day'
         )::date AS reading_date
       )
       INSERT INTO readings (user_id, reading_date, slot, value)
       SELECT
         $1,
         reading_days.reading_date,
         slots.slot,
         80 + mod(extract(doy FROM reading_days.reading_date)::int * 13, 180)
       FROM reading_days
       CROSS JOIN LATERAL unnest(
         ARRAY[
           'morning_fasting',
           'after_breakfast',
           'after_lunch',
           'after_dinner'
         ]::text[]
       ) WITH ORDINALITY AS slots(slot, position)
       WHERE slots.position <=
         1 + mod(extract(day FROM reading_days.reading_date)::int, 4)
       ON CONFLICT (user_id, reading_date, slot) DO UPDATE
         SET value = EXCLUDED.value,
             updated_at = now()
       WHERE readings.value IS DISTINCT FROM EXCLUDED.value`,
      [userId, lastMonth.from, lastMonth.to],
    );

    await tx.query(
      `WITH reading_days AS (
         SELECT generate_series(
           ($2::date - 29)::timestamp,
           $2::date::timestamp,
           interval '1 day'
         )::date AS reading_date
       )
       INSERT INTO readings (user_id, reading_date, slot, value)
       SELECT
         $1,
         reading_days.reading_date,
         slots.slot,
         80 + mod(extract(doy FROM reading_days.reading_date)::int * 13, 180)
       FROM reading_days
       CROSS JOIN LATERAL unnest(
         ARRAY[
           'morning_fasting',
           'after_breakfast',
           'after_lunch',
           'after_dinner'
         ]::text[]
       ) WITH ORDINALITY AS slots(slot, position)
       WHERE slots.position <=
         1 + mod(extract(day FROM reading_days.reading_date)::int, 4)
       ON CONFLICT (user_id, reading_date, slot) DO UPDATE
         SET value = EXCLUDED.value,
             updated_at = now()
       WHERE readings.value IS DISTINCT FROM EXCLUDED.value`,
      [userId, today],
    );

    return { userId, today, previousMonth: lastMonth };
  });
}

async function main() {
  const config = loadEnv();
  const db = createDb(config.databaseUrl);

  try {
    const result = await seedDemo({
      db,
      clock: createClock({ timezone: config.appTimezone }),
      passwordHasher: createPasswordHasher({ cost: config.bcryptCost }),
    });
    console.info(`Seeded ${DEMO_EMAIL} with readings through ${result.today}.`);
  } finally {
    await db.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error("Demo data seeding failed.", error);
    process.exitCode = 1;
  });
}
