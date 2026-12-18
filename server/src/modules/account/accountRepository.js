export function createAccountRepository({ db }) {
  return {
    async exportUserData(userId) {
      const { rows: profileRows } = await db.query(
        `SELECT id, name, email, role, created_at
         FROM users WHERE id = $1`,
        [userId],
      );
      if (!profileRows[0]) return null;

      const { rows: readings } = await db.query(
        `SELECT id, reading_date, slot, value, created_at, updated_at
         FROM readings
         WHERE user_id = $1
         ORDER BY reading_date DESC, slot ASC`,
        [userId],
      );

      return { profile: profileRows[0], readings };
    },

    async deleteAccount(userId) {
      return db.withTransaction(async (transaction) => {
        const { rowCount } = await transaction.query(
          "DELETE FROM users WHERE id = $1",
          [userId],
        );
        if (rowCount === 0) return false;

        await transaction.query(
          `DELETE FROM "session" WHERE sess->>'userId' = $1`,
          [userId],
        );
        return true;
      });
    },
  };
}
