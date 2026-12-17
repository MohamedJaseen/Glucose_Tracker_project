export const shorthands = undefined;

export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      email citext NOT NULL UNIQUE,
      password_hash text NOT NULL,
      role text NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'doctor')),
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE "session" (
      "sid" varchar NOT NULL,
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL,
      CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
    );

    CREATE INDEX "IDX_session_expire" ON "session" ("expire");
  `);
}

export async function down(pgm) {
  pgm.sql(`
    DROP TABLE "session";
    DROP TABLE users;
  `);
}
