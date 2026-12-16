import { describe, expect, it } from "vitest";
import { createClock } from "../../src/infra/clock.js";

describe("createClock", () => {
  it("uses the configured timezone to determine today around midnight", () => {
    const clock = createClock({
      timezone: "Asia/Kolkata",
      now: () => new Date("2025-01-01T18:31:00.000Z"),
    });

    expect(clock.today()).toBe("2025-01-02");
  });

  it("keeps the previous local date before timezone midnight", () => {
    const clock = createClock({
      timezone: "Asia/Kolkata",
      now: () => new Date("2025-01-01T18:29:00.000Z"),
    });

    expect(clock.today()).toBe("2025-01-01");
  });
});
