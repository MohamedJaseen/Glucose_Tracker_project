export const shorthands = undefined;

export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE readings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reading_date date NOT NULL,
      slot text NOT NULL CHECK (
        slot IN ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')
      ),
      value smallint NOT NULL CHECK (value BETWEEN 40 AND 600),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT readings_user_date_slot_key UNIQUE (user_id, reading_date, slot)
    );

    CREATE INDEX readings_user_date_idx ON readings (user_id, reading_date);
  `);
}

export async function down(pgm) {
  pgm.sql("DROP TABLE readings");
}
