import { describe, expect, it, vi } from "vitest";
import { createReadingService } from "../../../src/modules/readings/readingService.js";

const userId = "70bb4b92-a59e-4e31-b194-a370355ed3fc";
const readingId = "20bb4b92-a59e-4e31-b194-a370355ed3fc";
const validInput = {
  userId,
  reading_date: "2025-01-14",
  slot: "after_lunch",
  value: 110,
};

function createFixture({
  count = 0,
  hasSlot = false,
  existing = { id: readingId },
  today = "2025-01-15",
} = {}) {
  const transactionRepository = {
    countForDay: vi.fn().mockResolvedValue(count),
    hasSlot: vi.fn().mockResolvedValue(hasSlot),
    findOwnedForUpdate: vi.fn().mockResolvedValue(existing),
    create: vi.fn().mockResolvedValue({ id: "created-reading", ...validInput }),
    updateOwned: vi.fn().mockResolvedValue({ id: readingId, ...validInput }),
  };
  const readingRepository = {
    withDayLock: vi.fn((_options, work) => work(transactionRepository)),
    listForDay: vi.fn().mockResolvedValue([]),
    deleteOwned: vi.fn().mockResolvedValue(true),
  };
  const clock = { today: vi.fn(() => today) };

  return {
    service: createReadingService({ readingRepository, clock }),
    readingRepository,
    transactionRepository,
    clock,
  };
}

describe("ReadingService validation", () => {
  it("TC-RD-001 reports a missing value before validating other fields", async () => {
    const { service, readingRepository } = createFixture();

    await expect(
      service.create({ ...validInput, value: undefined, reading_date: "bad" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Please enter a glucose value.",
      field: "value",
    });
    expect(readingRepository.withDayLock).not.toHaveBeenCalled();
  });

  it.each([39, 601, 110.5, "110"])(
    "TC-RD-002/003 rejects value %s with the whole-number range message",
    async (value) => {
      const { service } = createFixture();

      await expect(
        service.create({ ...validInput, value }),
      ).rejects.toMatchObject({
        status: 400,
        message: "Value must be between 40 and 600 mg/dl.",
        field: "value",
      });
    },
  );

  it.each([40, 600])("TC-RD-002 accepts boundary value %s", async (value) => {
    const { service, transactionRepository } = createFixture();

    await service.create({ ...validInput, value });

    expect(transactionRepository.create).toHaveBeenCalledWith({ value });
  });

  it("TC-RD-004/008 rejects malformed dates and invalid slots", async () => {
    const { service } = createFixture();

    await expect(
      service.create({ ...validInput, reading_date: "2025-02-30" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Please enter a valid date.",
      field: "reading_date",
    });
    await expect(
      service.create({ ...validInput, slot: "overnight" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Please choose a valid reading slot.",
      field: "slot",
    });
  });

  it("TC-RD-004 compares date strings to Clock.today and rejects future dates", async () => {
    const { service, clock, readingRepository } = createFixture({
      today: "2025-01-15",
    });

    await expect(
      service.create({ ...validInput, reading_date: "2025-01-16" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Date cannot be in the future.",
      field: "reading_date",
    });
    expect(clock.today).toHaveBeenCalledOnce();
    expect(readingRepository.withDayLock).not.toHaveBeenCalled();
  });

  it("TC-RD-012 checks an invalid value before a future date", async () => {
    const { service, readingRepository } = createFixture();

    await expect(
      service.create({
        ...validInput,
        value: 39,
        reading_date: "2025-01-16",
      }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Value must be between 40 and 600 mg/dl.",
      field: "value",
    });
    expect(readingRepository.withDayLock).not.toHaveBeenCalled();
  });

  it("TC-RD-005 checks the daily limit before a duplicate slot", async () => {
    const { service, transactionRepository } = createFixture({
      count: 4,
      hasSlot: true,
    });

    await expect(service.create(validInput)).rejects.toMatchObject({
      status: 400,
      message: "You can add only 4 readings per day.",
      field: "reading_date",
    });
    expect(transactionRepository.countForDay).toHaveBeenCalledOnce();
    expect(transactionRepository.hasSlot).not.toHaveBeenCalled();
  });

  it("TC-RD-006 returns a 409 duplicate conflict with the correct article and label", async () => {
    const { service } = createFixture({ count: 1, hasSlot: true });

    await expect(service.create(validInput)).rejects.toMatchObject({
      status: 409,
      message: "You already have an After lunch reading for this date.",
      field: "slot",
    });
  });

  it("TC-RD-006 uses the correct article for a Morning fasting duplicate", async () => {
    const { service } = createFixture({ count: 1, hasSlot: true });

    await expect(
      service.create({ ...validInput, slot: "morning_fasting" }),
    ).rejects.toMatchObject({
      status: 409,
      message: "You already have a Morning fasting reading for this date.",
      field: "slot",
    });
  });

  it("TC-RD-010 excludes the updated reading from both target-day checks", async () => {
    const { service, transactionRepository, readingRepository } = createFixture(
      { count: 3, hasSlot: false },
    );

    await service.update({ ...validInput, id: readingId });

    expect(readingRepository.withDayLock).toHaveBeenCalledWith(
      { userId, reading_date: validInput.reading_date, slot: validInput.slot },
      expect.any(Function),
    );
    expect(transactionRepository.countForDay).toHaveBeenCalledWith(readingId);
    expect(transactionRepository.hasSlot).toHaveBeenCalledWith(readingId);
  });

  it("TC-RD-009 uses a 404 for an update when the owned row does not exist", async () => {
    const { service, transactionRepository } = createFixture({
      existing: null,
    });

    await expect(
      service.update({ ...validInput, id: readingId }),
    ).rejects.toMatchObject({
      status: 404,
      message: "Reading not found.",
    });
    expect(transactionRepository.countForDay).not.toHaveBeenCalled();
  });
});
