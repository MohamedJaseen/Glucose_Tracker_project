import { describe, expect, it, vi } from "vitest";
import { createReminderRepository } from "../../../src/modules/reminders/reminderRepository.js";

describe("ReminderRepository", () => {
  it("finds patient ids with fewer than four readings using one aggregate query", async () => {
    const db = {
      query: vi.fn().mockResolvedValue({
        rows: [{ user_id: "patient-1" }, { user_id: "patient-2" }],
      }),
    };
    const repository = createReminderRepository({ db });

    await expect(
      repository.findPatientsNeedingReminder("2026-12-18"),
    ).resolves.toEqual(["patient-1", "patient-2"]);

    expect(db.query).toHaveBeenCalledOnce();
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("HAVING count(reading.id) < 4"),
      ["2026-12-18"],
    );
    const [query] = db.query.mock.calls[0];
    expect(query).toContain("patient.role = 'patient'");
    expect(query).toContain("LEFT JOIN readings");
    expect(query).not.toContain("SELECT reading.");
  });
});
