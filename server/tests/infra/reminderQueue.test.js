import { describe, expect, it, vi } from "vitest";
import {
  createReminderQueueWorker,
  redisConnectionOptions,
  REMINDER_CRON_PATTERN,
  REMINDER_QUEUE_NAME,
} from "../../src/infra/reminderQueue.js";

class FakeQueue {
  constructor(name, options) {
    FakeQueue.instance = this;
    this.name = name;
    this.options = options;
    this.add = vi.fn().mockResolvedValue({});
    this.upsertJobScheduler = vi.fn().mockResolvedValue({});
    this.close = vi.fn().mockResolvedValue(undefined);
  }
}

class FakeWorker {
  constructor(name, processor, options) {
    FakeWorker.instance = this;
    this.name = name;
    this.processor = processor;
    this.options = options;
    this.on = vi.fn();
    this.close = vi.fn().mockResolvedValue(undefined);
  }
}

describe("ReminderQueueWorker", () => {
  it("schedules in the configured timezone and enqueues a date-keyed job", async () => {
    const reminderRepository = {
      findPatientsNeedingReminder: vi.fn().mockResolvedValue(["patient-1"]),
    };
    const clock = { today: vi.fn(() => "2026-12-18") };
    const logger = { info: vi.fn(), error: vi.fn() };
    const runtime = createReminderQueueWorker({
      redisUrl: "redis://localhost:6379",
      timezone: "Asia/Kolkata",
      reminderRepository,
      clock,
      logger,
      QueueClass: FakeQueue,
      WorkerClass: FakeWorker,
    });

    await runtime.schedule;

    const queue = FakeQueue.instance;
    const worker = FakeWorker.instance;
    expect(queue.name).toBe(REMINDER_QUEUE_NAME);
    expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
      "daily-reminder-scheduler",
      { pattern: REMINDER_CRON_PATTERN, tz: "Asia/Kolkata" },
      {
        name: "schedule-daily-reminder",
        data: {},
        opts: { removeOnComplete: true },
      },
    );

    await worker.processor({ name: "schedule-daily-reminder" });
    expect(queue.add).toHaveBeenCalledWith(
      "daily-reminder",
      { date: "2026-12-18" },
      {
        jobId: "daily-reminder-2026-12-18",
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: false,
      },
    );

    await worker.processor({ name: "daily-reminder" });
    expect(reminderRepository.findPatientsNeedingReminder).toHaveBeenCalledWith(
      "2026-12-18",
    );
    expect(logger.info).toHaveBeenCalledWith({
      event: "reminder.due",
      userId: "patient-1",
      date: "2026-12-18",
    });

    await runtime.close();
    expect(worker.close).toHaveBeenCalledOnce();
    expect(queue.close).toHaveBeenCalledOnce();
  });

  it("converts Redis URLs to BullMQ connection options", () => {
    expect(
      redisConnectionOptions("rediss://user:p%40ss@redis.example:6380/2"),
    ).toEqual({
      host: "redis.example",
      port: 6380,
      username: "user",
      password: "p@ss",
      db: 2,
      maxRetriesPerRequest: null,
      tls: {},
    });
  });
});
