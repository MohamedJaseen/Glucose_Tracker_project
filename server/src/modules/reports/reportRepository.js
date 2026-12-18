import { READING_SLOTS } from "../../domain/slots.js";

export function createReportRepository({ db }) {
  return {
    async getTrend({ userId, from, to }) {
      const { rows } = await db.query(
        `SELECT reading_date::text AS reading_date, slot, value
         FROM readings
         WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
         ORDER BY reading_date, array_position($4::text[], slot)`,
        [userId, from, to, READING_SLOTS],
      );
      return rows;
    },

    async getPeriodStats({
      userId,
      date,
      monthFrom,
      previousMonthFrom,
      previousMonthTo,
    }) {
      const { rows } = await db.query(
        `SELECT
           count(*) FILTER (WHERE reading_date = $3)::int AS daily_count,
           max(value) FILTER (WHERE reading_date = $3) AS daily_highest,
           min(value) FILTER (WHERE reading_date = $3) AS daily_lowest,
           round(avg(value) FILTER (WHERE reading_date = $3), 1) AS daily_average,
           json_agg(
             json_build_object('id', id, 'slot', slot, 'value', value)
             ORDER BY array_position($6::text[], slot)
           ) FILTER (WHERE reading_date = $3) AS daily_readings,

           count(*) FILTER (WHERE reading_date BETWEEN $4 AND $3)::int AS month_to_date_count,
           max(value) FILTER (WHERE reading_date BETWEEN $4 AND $3) AS month_to_date_highest,
           min(value) FILTER (WHERE reading_date BETWEEN $4 AND $3) AS month_to_date_lowest,
           round(avg(value) FILTER (WHERE reading_date BETWEEN $4 AND $3), 1) AS month_to_date_average,

           count(*) FILTER (WHERE reading_date BETWEEN $2 AND $5)::int AS previous_month_count,
           max(value) FILTER (WHERE reading_date BETWEEN $2 AND $5) AS previous_month_highest,
           min(value) FILTER (WHERE reading_date BETWEEN $2 AND $5) AS previous_month_lowest,
           round(avg(value) FILTER (WHERE reading_date BETWEEN $2 AND $5), 1) AS previous_month_average
         FROM readings
         WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
        [
          userId,
          previousMonthFrom,
          date,
          monthFrom,
          previousMonthTo,
          READING_SLOTS,
        ],
      );
      return rows[0];
    },
  };
}
