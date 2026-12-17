import {
  daily,
  isValidDateString,
  isValidMonthString,
  monthRange,
  monthToDate,
  previousMonth,
} from "../../domain/dateRanges.js";
import { normalizeStats } from "../../domain/reportStats.js";
import { READING_SLOT_LABELS } from "../../domain/slots.js";
import { ValidationError } from "../../shared/errors.js";

function normalizePeriodStats(stats, prefix) {
  return normalizeStats({
    count: stats[`${prefix}_count`],
    highest: stats[`${prefix}_highest`],
    lowest: stats[`${prefix}_lowest`],
    average: stats[`${prefix}_average`],
  });
}

function normalizeDailyReadings(readings = []) {
  return readings.map(({ id, slot, value }) => ({
    id,
    slot: READING_SLOT_LABELS[slot],
    value: Number(value),
  }));
}

export function createReportService({ reportRepository, clock }) {
  return {
    async getTrend({ userId, month: requestedMonth }) {
      const month = requestedMonth ?? clock.today().slice(0, 7);
      if (!isValidMonthString(month)) {
        throw new ValidationError(
          "Month must be a valid YYYY-MM month.",
          "month",
        );
      }

      const range = monthRange(month);
      const readings = await reportRepository.getTrend({
        userId,
        ...range,
      });

      return {
        month,
        readings: readings.map(({ reading_date, slot, value }) => ({
          date: reading_date,
          slot: READING_SLOT_LABELS[slot],
          value: Number(value),
        })),
      };
    },

    async getReport({ userId, date: requestedDate }) {
      const today = clock.today();
      const date = requestedDate ?? today;

      if (!isValidDateString(date)) {
        throw new ValidationError(
          "Date must be a valid YYYY-MM-DD date.",
          "date",
        );
      }

      if (date > today) {
        throw new ValidationError("Date cannot be in the future.", "date");
      }

      const ranges = {
        daily: daily(date),
        monthToDate: monthToDate(date),
        previousMonth: previousMonth(date),
      };
      const stats = await reportRepository.getPeriodStats({
        userId,
        date,
        monthFrom: ranges.monthToDate.from,
        previousMonthFrom: ranges.previousMonth.from,
        previousMonthTo: ranges.previousMonth.to,
      });

      return {
        date,
        daily: {
          range: ranges.daily,
          ...normalizePeriodStats(stats, "daily"),
          readings: normalizeDailyReadings(stats.daily_readings ?? []),
        },
        monthToDate: {
          range: ranges.monthToDate,
          ...normalizePeriodStats(stats, "month_to_date"),
        },
        previousMonth: {
          range: ranges.previousMonth,
          ...normalizePeriodStats(stats, "previous_month"),
        },
      };
    },
  };
}
