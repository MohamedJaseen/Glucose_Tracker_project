import { describe, expect, it, vi } from "vitest";
import { createReportRepository } from "../../../src/modules/reports/reportRepository.js";

describe("ReportRepository", () => {
  it("queries a user's trend readings within the selected month", async () => {
    const db = {
      query: vi.fn().mockResolvedValue({
        rows: [{ reading_date: "2026-10-01", slot: "after_lunch", value: 140 }],
      }),
    };
    const repository = createReportRepository({ db });
    const userId = "70bb4b92-a59e-4e31-b194-a370355ed3fc";

    await expect(
      repository.getTrend({
        userId,
        from: "2026-10-01",
        to: "2026-10-31",
      }),
    ).resolves.toEqual([
      { reading_date: "2026-10-01", slot: "after_lunch", value: 140 },
    ]);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining(
        "WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3",
      ),
      [userId, "2026-10-01", "2026-10-31", expect.any(Array)],
    );
  });

  it("TC-020 uses one parameterized database query for all periods and the daily readings", async () => {
    const db = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            daily_count: 0,
            daily_readings: null,
          },
        ],
      }),
    };
    const repository = createReportRepository({ db });

    await repository.getPeriodStats({
      userId: "70bb4b92-a59e-4e31-b194-a370355ed3fc",
      date: "2026-10-15",
      monthFrom: "2026-10-01",
      previousMonthFrom: "2026-09-01",
      previousMonthTo: "2026-09-30",
    });

    expect(db.query).toHaveBeenCalledOnce();
    const [query, parameters] = db.query.mock.calls[0];
    expect(query).toContain("max(value) FILTER");
    expect(query).toContain("min(value) FILTER");
    expect(query).toContain("round(avg(value) FILTER");
    expect(query).toContain("count(*) FILTER");
    expect(query).toContain("json_agg");
    expect(query).toContain("WHERE user_id = $1");
    expect(parameters.slice(0, 5)).toEqual([
      "70bb4b92-a59e-4e31-b194-a370355ed3fc",
      "2026-09-01",
      "2026-10-15",
      "2026-10-01",
      "2026-09-30",
    ]);
  });
});
