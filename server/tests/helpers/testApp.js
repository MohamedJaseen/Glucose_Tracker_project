import { createApp } from "../../src/app.js";
import { createDb } from "../../src/infra/db.js";
import { createLogger } from "../../src/shared/logger.js";

export function testApp({ db, config = {} } = {}) {
  const testDb = db ?? createDb(process.env.TEST_DATABASE_URL);
  const logger = createLogger({ level: "silent" });

  return {
    app: createApp({ db: testDb, config, logger }),
    db: testDb,
  };
}

export async function truncate(db, tables) {
  if (tables.length === 0) return;
  const identifiers = tables
    .map((table) => `"${table.replaceAll('"', '""')}"`)
    .join(", ");
  await db.query(`TRUNCATE TABLE ${identifiers} RESTART IDENTITY CASCADE`);
}
