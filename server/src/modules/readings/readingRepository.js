import { buildReadingMessage } from "../../domain/readingMessages.js";
import { READING_SLOTS } from "../../domain/slots.js";
import { ConflictError, ValidationError } from "../../shared/errors.js";

const READING_COLUMNS =
  "id, user_id, reading_date::text AS reading_date, slot, value, created_at, updated_at";

function mapConstraintError(error, slot) {
  if (error.code === "23505") {
    throw new ConflictError(buildReadingMessage("slotDuplicate", slot), "slot");
  }
  if (error.code === "23514") {
    throw new ValidationError(buildReadingMessage("valueInvalid"), "value");
  }
  throw error;
}

export function createReadingRepository({ db }) {
  return {
    async withDayLock({ userId, reading_date, slot }, work) {
      try {
        return await db.withTransaction(async (tx) => {
          await tx.query(
            "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
            [`${userId}:${reading_date}`],
          );

          const transactionRepository = {
            async countForDay(excludeId) {
              const { rows } = await tx.query(
                `SELECT count(*)::int AS count
                 FROM readings
                 WHERE user_id = $1 AND reading_date = $2
                   AND ($3::uuid IS NULL OR id <> $3)`,
                [userId, reading_date, excludeId ?? null],
              );
              return rows[0].count;
            },

            async hasSlot(excludeId) {
              const { rows } = await tx.query(
                `SELECT 1 FROM readings
                 WHERE user_id = $1 AND reading_date = $2 AND slot = $3
                   AND ($4::uuid IS NULL OR id <> $4)
                 LIMIT 1`,
                [userId, reading_date, slot, excludeId ?? null],
              );
              return rows.length > 0;
            },

            async findOwnedForUpdate(id) {
              const { rows } = await tx.query(
                `SELECT id FROM readings WHERE id = $1 AND user_id = $2 FOR UPDATE`,
                [id, userId],
              );
              return rows[0] ?? null;
            },

            async create({ value }) {
              const { rows } = await tx.query(
                `INSERT INTO readings (user_id, reading_date, slot, value)
                 VALUES ($1, $2, $3, $4)
                 RETURNING ${READING_COLUMNS}`,
                [userId, reading_date, slot, value],
              );
              return rows[0];
            },

            async updateOwned(id, { value }) {
              const { rows } = await tx.query(
                `UPDATE readings
                 SET reading_date = $3, slot = $4, value = $5, updated_at = now()
                 WHERE id = $1 AND user_id = $2
                 RETURNING ${READING_COLUMNS}`,
                [id, userId, reading_date, slot, value],
              );
              return rows[0] ?? null;
            },
          };

          return await work(transactionRepository);
        });
      } catch (error) {
        mapConstraintError(error, slot);
      }
    },

    async listForDay(userId, reading_date) {
      const { rows } = await db.query(
        `SELECT ${READING_COLUMNS}
         FROM readings
         WHERE user_id = $1 AND reading_date = $2
         ORDER BY array_position($3::text[], slot)`,
        [userId, reading_date, READING_SLOTS],
      );
      return rows;
    },

    async listPageForUser(userId, { limit, offset }) {
      const [countResult, dataResult] = await Promise.all([
        db.query(
          "SELECT count(*)::int AS total FROM readings WHERE user_id = $1",
          [userId],
        ),
        db.query(
          `SELECT ${READING_COLUMNS}
           FROM readings
           WHERE user_id = $1
           ORDER BY reading_date DESC, created_at DESC, id DESC
           LIMIT $2 OFFSET $3`,
          [userId, limit, offset],
        ),
      ]);

      return {
        data: dataResult.rows,
        total: countResult.rows[0].total,
      };
    },

    async deleteOwned(id, userId) {
      const { rows } = await db.query(
        `DELETE FROM readings
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, userId],
      );
      return rows.length > 0;
    },
  };
}
