import { describe, expect, it } from "vitest";
import { normalizeStats } from "../../src/domain/reportStats.js";

describe("normalizeStats", () => {
  it("TC-020 normalizes PostgreSQL numeric strings, including average, to numbers", () => {
    const stats = normalizeStats({
      count: 3,
      highest: 202,
      lowest: 81,
      average: "133.7",
    });

    expect(stats).toEqual({
      count: 3,
      highest: 202,
      lowest: 81,
      average: 133.7,
    });
    expect(typeof stats.average).toBe("number");
  });

  it("TC-019 returns null statistics for an empty period", () => {
    expect(
      normalizeStats({
        count: "0",
        highest: null,
        lowest: null,
        average: null,
      }),
    ).toEqual({ count: 0, highest: null, lowest: null, average: null });
  });
});
