import { describe, expect, it, vi } from "vitest";
import { createReminderProcessor } from "../../../src/modules/reminders/reminderProcessor.js";

describe("ReminderProcessor", () => {
  it("queries today's due patients and logs one minimal structured event per patient", async () => {
    const reminderRepository = {
      findPatientsNeedingReminder: vi
        .fn()
        .mockResolvedValue(["patient-1", "patient-2"]),
    };
    const clock = { today: vi.fn(() => "2026-12-18") };
    const logger = { info: vi.fn() };
    const processReminders = createReminderProcessor({
      reminderRepository,
      clock,
      logger,
    });

    await expect(processReminders()).resolves.toBe(2);

    expect(
      reminderRepository.findPatientsNeedingReminder,
    ).toHaveBeenCalledOnce();
    expect(reminderRepository.findPatientsNeedingReminder).toHaveBeenCalledWith(
      "2026-12-18",
    );
    expect(logger.info).toHaveBeenNthCalledWith(1, {
      event: "reminder.due",
      userId: "patient-1",
      date: "2026-12-18",
    });
    expect(logger.info).toHaveBeenNthCalledWith(2, {
      event: "reminder.due",
      userId: "patient-2",
      date: "2026-12-18",
    });
  });

  it("does not log when no patients need a reminder", async () => {
    const logger = { info: vi.fn() };
    const processReminders = createReminderProcessor({
      reminderRepository: {
        findPatientsNeedingReminder: vi.fn().mockResolvedValue([]),
      },
      clock: { today: () => "2026-12-18" },
      logger,
    });

    await expect(processReminders()).resolves.toBe(0);
    expect(logger.info).not.toHaveBeenCalled();
  });
});
