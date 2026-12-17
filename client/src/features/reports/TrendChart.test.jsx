import { describe, expect, it } from "vitest";
import { buildTrendChartData } from "./TrendChart.jsx";

describe("buildTrendChartData", () => {
  it("TC-027 keeps every day in the month and leaves missing slot/day values empty", () => {
    const data = buildTrendChartData("2026-10", [
      {
        date: "2026-10-01",
        slot: "Morning fasting",
        value: 100,
      },
      {
        date: "2026-10-03",
        slot: "After lunch",
        value: 145,
      },
    ]);

    expect(data).toHaveLength(31);
    expect(data[0]).toMatchObject({
      date: "2026-10-01",
      morning_fasting: 100,
      after_breakfast: null,
      after_lunch: null,
      after_dinner: null,
    });
    expect(data[1]).toMatchObject({
      date: "2026-10-02",
      morning_fasting: null,
      after_lunch: null,
    });
    expect(data[2].after_lunch).toBe(145);
  });
});
