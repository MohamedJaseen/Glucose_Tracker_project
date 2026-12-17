import { describe, expect, it, vi } from "vitest";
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
  it("TC-014 maps unique violations to the duplicate-slot conflict", async () => {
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

  it("TC-011 maps check violations to the glucose range error", async () => {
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

  describe("ReadingRepository paginated list", () => {
    it("returns an owner-scoped newest-first page and its total count", async () => {
      const db = {
        query: vi
          .fn()
          .mockResolvedValueOnce({ rows: [{ total: 21 }] })
          .mockResolvedValueOnce({ rows: [{ id: "newest-reading" }] }),
      };
      const repository = createReadingRepository({ db });
      const userId = "70bb4b92-a59e-4e31-b194-a370355ed3fc";

      await expect(
        repository.listPageForUser(userId, { limit: 20, offset: 20 }),
      ).resolves.toEqual({
        data: [{ id: "newest-reading" }],
        total: 21,
      });

      expect(db.query).toHaveBeenCalledTimes(2);
      expect(db.query.mock.calls[0][0]).toContain("WHERE user_id = $1");
      expect(db.query.mock.calls[1][0]).toContain(
        "ORDER BY reading_date DESC, created_at DESC, id DESC",
      );
      expect(db.query.mock.calls[1]).toEqual([
        expect.any(String),
        [userId, 20, 20],
      ]);
    });
  });
});
