export const shorthands = undefined;

export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE doctor_access (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      patient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      granted_at timestamptz NOT NULL DEFAULT now(),
      revoked_at timestamptz,
      CONSTRAINT doctor_access_different_users CHECK (patient_id <> doctor_id)
    );

    CREATE UNIQUE INDEX doctor_access_active_patient_doctor_idx
      ON doctor_access (patient_id, doctor_id)
      WHERE revoked_at IS NULL;

    CREATE INDEX doctor_access_active_doctor_idx
      ON doctor_access (doctor_id, patient_id)
      WHERE revoked_at IS NULL;
  `);
}

export async function down(pgm) {
  pgm.sql("DROP TABLE doctor_access");
}
