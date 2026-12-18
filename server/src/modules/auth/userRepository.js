import { ConflictError } from "../../shared/errors.js";

export function createUserRepository({ db }) {
  return {
    async findByEmail(email) {
      const { rows } = await db.query(
        `SELECT id, name, email, password_hash, role, created_at
         FROM users WHERE email = $1`,
        [email],
      );
      return rows[0] ?? null;
    },

    async findById(id) {
      const { rows } = await db.query(
        `SELECT id, name, email, password_hash, role, created_at
         FROM users WHERE id = $1`,
        [id],
      );
      return rows[0] ?? null;
    },

    async create({ name, email, passwordHash }) {
      try {
        const { rows } = await db.query(
          `INSERT INTO users (name, email, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, name, email, password_hash, role, created_at`,
          [name, email, passwordHash],
        );
        return rows[0];
      } catch (error) {
        if (error.code === "23505") {
          throw new ConflictError("An account with this email already exists.");
        }
        throw error;
      }
    },

    async createDoctor({ name, email, passwordHash }) {
      try {
        const { rows } = await db.query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, 'doctor')
           RETURNING id, name, email, role, created_at`,
          [name, email, passwordHash],
        );
        return rows[0];
      } catch (error) {
        if (error.code === "23505") {
          throw new ConflictError("An account with this email already exists.");
        }
        throw error;
      }
    },
  };
}
