import connectPgSimple from "connect-pg-simple";
import session from "express-session";
import pg from "pg";

const PgSessionStore = connectPgSimple(session);

export function createSessionStore({ url, logger }) {
  const pool = new pg.Pool({ connectionString: url });
  const store = new PgSessionStore({
    pool,
    tableName: "session",
    createTableIfMissing: false,
    errorLog: (_message, error) =>
      logger.error({ err: error }, "Session store error"),
  });

  return {
    store,
    async close() {
      await store.close();
      await pool.end();
    },
  };
}
