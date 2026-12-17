import { describe, expect, it } from "vitest";
import { createReadingRepository } from "../../../src/modules/readings/readingRepository.js";

const lockArgs = {
  userId: "70bb4b92-a59e-4e31-b194-a370355ed3fc",
  reading_date: "2025-01-14",
  slot: "after_lunch",
};

function createRepository(insertError) {
  const db = {
    withTransaction(work) {
      return work({
        async query(query) {
          if (query.startsWith("INSERT")) throw insertError;
          return { rows: [] };
        },
      });
    },
  };
  return createReadingRepository({ db });
}

describe("ReadingRepository constraint mapping", () => {
  it("TC-RD-007 maps unique violations to the duplicate-slot conflict", async () => {
    const repository = createRepository({ code: "23505" });

    await expect(
      repository.withDayLock(lockArgs, (transaction) =>
        transaction.create({ value: 110 }),
      ),
    ).rejects.toMatchObject({
      status: 409,
      message: "You already have an After lunch reading for this date.",
      field: "slot",
    });
  });

  it("TC-RD-002 maps check violations to the glucose range error", async () => {
    const repository = createRepository({ code: "23514" });

    await expect(
      repository.withDayLock(lockArgs, (transaction) =>
        transaction.create({ value: 110 }),
      ),
    ).rejects.toMatchObject({
      status: 400,
      message: "Value must be between 40 and 600 mg/dl.",
      field: "value",
    });
  });
});
