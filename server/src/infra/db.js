import pg from "pg";

const { Pool } = pg;

export function createDb(url) {
  const pool = new Pool({ connectionString: url });

  return {
    query(text, values) {
      return pool.query(text, values);
    },
    async withTransaction(work) {
      const client = await pool.connect();

      try {
        await client.query("BEGIN");
        const result = await work({
          query: (text, values) => client.query(text, values),
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close() {
      return pool.end();
    },
  };
}
