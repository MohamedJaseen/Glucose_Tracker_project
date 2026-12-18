export function createAccessRepository({ db }) {
  return {
    async findDoctorByEmail(email) {
      const { rows } = await db.query(
        `SELECT id FROM users WHERE email = $1 AND role = 'doctor'`,
        [email],
      );
      return rows[0] ?? null;
    },

    async grant(patientId, doctorId) {
      try {
        await db.query(
          `INSERT INTO doctor_access (patient_id, doctor_id)
           VALUES ($1, $2)`,
          [patientId, doctorId],
        );
        return true;
      } catch (error) {
        if (error.code === "23505") return false;
        throw error;
      }
    },

    async listForPatient(patientId) {
      const { rows } = await db.query(
        `SELECT access.id, doctor.id AS doctor_id, doctor.name AS doctor_name,
                doctor.email AS doctor_email, access.granted_at
         FROM doctor_access AS access
         JOIN users AS doctor ON doctor.id = access.doctor_id
         WHERE access.patient_id = $1 AND access.revoked_at IS NULL
         ORDER BY access.granted_at, access.id`,
        [patientId],
      );
      return rows;
    },

    async revokeForPatient(accessId, patientId) {
      const { rows } = await db.query(
        `UPDATE doctor_access
         SET revoked_at = now()
         WHERE id = $1 AND patient_id = $2 AND revoked_at IS NULL
         RETURNING id`,
        [accessId, patientId],
      );
      return rows.length > 0;
    },

    async listPatientsForDoctor(doctorId) {
      const { rows } = await db.query(
        `SELECT patient.id, patient.name, patient.email, access.granted_at
         FROM doctor_access AS access
         JOIN users AS patient ON patient.id = access.patient_id
         WHERE access.doctor_id = $1 AND access.revoked_at IS NULL
         ORDER BY patient.name, patient.id`,
        [doctorId],
      );
      return rows;
    },

    async hasActiveGrant(patientId, doctorId) {
      const { rows } = await db.query(
        `SELECT 1 FROM doctor_access
         WHERE patient_id = $1 AND doctor_id = $2 AND revoked_at IS NULL
         LIMIT 1`,
        [patientId, doctorId],
      );
      return rows.length > 0;
    },
  };
}
