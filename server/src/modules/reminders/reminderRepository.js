export function createReminderRepository({ db }) {
  return {
    async findPatientsNeedingReminder(date) {
      const { rows } = await db.query(
        `SELECT patient.id AS user_id
         FROM users AS patient
         LEFT JOIN readings AS reading
           ON reading.user_id = patient.id
          AND reading.reading_date = $1
         WHERE patient.role = 'patient'
         GROUP BY patient.id
         HAVING count(reading.id) < 4
         ORDER BY patient.id`,
        [date],
      );
      return rows.map(({ user_id }) => user_id);
    },
  };
}
