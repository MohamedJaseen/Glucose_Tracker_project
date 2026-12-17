import { describe, expect, it, vi } from "vitest";
import { createReportService } from "../../../src/modules/reports/reportService.js";

const userId = "70bb4b92-a59e-4e31-b194-a370355ed3fc";

function createService({ stats, today = "2026-10-15" } = {}) {
  const reportRepository = {
    getTrend: vi.fn().mockResolvedValue([
      {
        reading_date: "2026-10-01",
        slot: "morning_fasting",
        value: "105",
      },
    ]),
    getPeriodStats: vi.fn().mockResolvedValue(
      stats ?? {
        daily_count: 2,
        daily_highest: 160,
        daily_lowest: 100,
        daily_average: "130.0",
        daily_readings: [
          {
            id: "reading-1",
            slot: "morning_fasting",
            value: 100,
          },
        ],
        month_to_date_count: 2,
        month_to_date_highest: 160,
        month_to_date_lowest: 100,
        month_to_date_average: "130.0",
        previous_month_count: 0,
        previous_month_highest: null,
        previous_month_lowest: null,
        previous_month_average: null,
      },
    ),
  };
  const clock = { today: vi.fn(() => today) };

  return {
    service: createReportService({ reportRepository, clock }),
    reportRepository,
    clock,
  };
}

describe("ReportService", () => {
  it("returns slot-labeled trend readings for the requested month", async () => {
    const { service, reportRepository } = createService();

    await expect(
      service.getTrend({ userId, month: "2026-10" }),
    ).resolves.toEqual({
      month: "2026-10",
      readings: [
        {
          date: "2026-10-01",
          slot: "Morning fasting",
          value: 105,
        },
      ],
    });
    expect(reportRepository.getTrend).toHaveBeenCalledWith({
      userId,
      from: "2026-10-01",
      to: "2026-10-31",
    });
  });

  it("defaults trend month from Clock.today and rejects invalid months", async () => {
    const { service, clock, reportRepository } = createService();

    await service.getTrend({ userId });
    expect(clock.today).toHaveBeenCalledOnce();
    expect(reportRepository.getTrend).toHaveBeenCalledWith({
      userId,
      from: "2026-10-01",
      to: "2026-10-31",
    });
    await expect(
      service.getTrend({ userId, month: "2026-13" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Month must be a valid YYYY-MM month.",
      field: "month",
    });
  });

  it("TC-019 defaults the date from Clock and requests all three ranges once for that user", async () => {
    const { service, reportRepository, clock } = createService();
    const report = await service.getReport({ userId });

    expect(clock.today).toHaveBeenCalledOnce();
    expect(reportRepository.getPeriodStats).toHaveBeenCalledOnce();
    expect(reportRepository.getPeriodStats).toHaveBeenCalledWith({
      userId,
      date: "2026-10-15",
      monthFrom: "2026-10-01",
      previousMonthFrom: "2026-09-01",
      previousMonthTo: "2026-09-30",
    });
    expect(report).toMatchObject({
      date: "2026-10-15",
      daily: {
        range: { from: "2026-10-15", to: "2026-10-15" },
        count: 2,
        highest: 160,
        lowest: 100,
        average: 130,
        readings: [
          {
            id: "reading-1",
            slot: "Morning fasting",
            value: 100,
          },
        ],
      },
      monthToDate: {
        range: { from: "2026-10-01", to: "2026-10-15" },
        count: 2,
        average: 130,
      },
      previousMonth: {
        range: { from: "2026-09-01", to: "2026-09-30" },
        count: 0,
        highest: null,
        lowest: null,
        average: null,
      },
    });
  });

  it("TC-019 rejects malformed dates with a 400 validation error", async () => {
    const { service, reportRepository } = createService();

    await expect(
      service.getReport({ userId, date: "2026-02-30" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Date must be a valid YYYY-MM-DD date.",
      field: "date",
    });
    expect(reportRepository.getPeriodStats).not.toHaveBeenCalled();
  });

  it("TC-019 rejects future dates with the requested message", async () => {
    const { service, reportRepository } = createService({
      today: "2026-10-15",
    });

    await expect(
      service.getReport({ userId, date: "2026-10-16" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Date cannot be in the future.",
      field: "date",
    });
    expect(reportRepository.getPeriodStats).not.toHaveBeenCalled();
  });
});
