import { describe, expect, it } from "vitest";
import {
  daily,
  isValidDateString,
  isValidMonthString,
  monthRange,
  monthToDate,
  previousMonth,
} from "../../src/domain/dateRanges.js";

describe("dateRanges", () => {
  it.each([
    ["2024-02", { from: "2024-02-01", to: "2024-02-29" }],
    ["2025-02", { from: "2025-02-01", to: "2025-02-28" }],
    ["2026-10", { from: "2026-10-01", to: "2026-10-31" }],
  ])("returns whole-month boundaries for %s", (month, expected) => {
    expect(isValidMonthString(month)).toBe(true);
    expect(monthRange(month)).toEqual(expected);
  });

  it.each(["2026-13", "2026-00", "26-10", "2026/10"])(
    "rejects an invalid month: %s",
    (month) => {
      expect(isValidMonthString(month)).toBe(false);
      expect(() => monthRange(month)).toThrow(RangeError);
    },
  );

  it("builds a one-day range", () => {
    expect(daily("2026-10-15")).toEqual({
      from: "2026-10-15",
      to: "2026-10-15",
    });
  });

  it.each([
    ["01", "2026-01-01"],
    ["02", "2026-02-01"],
    ["03", "2026-03-01"],
    ["04", "2026-04-01"],
    ["05", "2026-05-01"],
    ["06", "2026-06-01"],
    ["07", "2026-07-01"],
    ["08", "2026-08-01"],
    ["09", "2026-09-01"],
    ["10", "2026-10-01"],
    ["11", "2026-11-01"],
    ["12", "2026-12-01"],
  ])("returns month-to-date boundaries for month %s", (month, from) => {
    const date = `2026-${month}-15`;
    expect(monthToDate(date)).toEqual({ from, to: date });
  });

  it.each([
    ["01", "2025-12-01", "2025-12-31"],
    ["02", "2026-01-01", "2026-01-31"],
    ["03", "2026-02-01", "2026-02-28"],
    ["04", "2026-03-01", "2026-03-31"],
    ["05", "2026-04-01", "2026-04-30"],
    ["06", "2026-05-01", "2026-05-31"],
    ["07", "2026-06-01", "2026-06-30"],
    ["08", "2026-07-01", "2026-07-31"],
    ["09", "2026-08-01", "2026-08-31"],
    ["10", "2026-09-01", "2026-09-30"],
    ["11", "2026-10-01", "2026-10-31"],
    ["12", "2026-11-01", "2026-11-30"],
  ])("returns the complete previous month for month %s", (month, from, to) => {
    expect(previousMonth(`2026-${month}-15`)).toEqual({ from, to });
  });

  it.each([
    ["2024-03-01", { from: "2024-02-01", to: "2024-02-29" }],
    ["2025-03-01", { from: "2025-02-01", to: "2025-02-28" }],
    ["2000-03-15", { from: "2000-02-01", to: "2000-02-29" }],
    ["2100-03-15", { from: "2100-02-01", to: "2100-02-28" }],
  ])("handles leap-year boundaries for %s", (date, expected) => {
    expect(previousMonth(date)).toEqual(expected);
  });

  it("handles the first day of a month and year rollover", () => {
    expect(monthToDate("2026-01-01")).toEqual({
      from: "2026-01-01",
      to: "2026-01-01",
    });
    expect(previousMonth("2026-01-01")).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
  });

  it("accepts leap day only in leap years", () => {
    expect(isValidDateString("2024-02-29")).toBe(true);
    expect(isValidDateString("2025-02-29")).toBe(false);
    expect(monthToDate("2024-02-29")).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    });
  });

  it.each([
    "2026-02-29",
    "2026-13-01",
    "2026-00-15",
    "2026-10-00",
    "2026-10-32",
    "26-10-15",
    "2026/10/15",
  ])("rejects invalid date strings: %s", (date) => {
    expect(isValidDateString(date)).toBe(false);
    expect(() => daily(date)).toThrow(RangeError);
  });
});
