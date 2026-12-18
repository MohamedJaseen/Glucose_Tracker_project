import { Queue, Worker } from "bullmq";
import { createReminderProcessor } from "../modules/reminders/reminderProcessor.js";

export const REMINDER_QUEUE_NAME = "sweety-daily-reminders";
export const REMINDER_CRON_PATTERN = "0 20 * * *";

export function redisConnectionOptions(redisUrl) {
  const url = new URL(redisUrl);
  const options = {
    host: url.hostname,
    port: Number(url.port || 6379),
    maxRetriesPerRequest: null,
  };

  if (url.username) options.username = decodeURIComponent(url.username);
  if (url.password) options.password = decodeURIComponent(url.password);
  if (url.pathname.length > 1) options.db = Number(url.pathname.slice(1));
  if (url.protocol === "rediss:") options.tls = {};

  return options;
}

export function createReminderQueueWorker({
  redisUrl,
  timezone,
  reminderRepository,
  clock,
  logger,
  QueueClass = Queue,
  WorkerClass = Worker,
}) {
  const connection = redisConnectionOptions(redisUrl);
  const queue = new QueueClass(REMINDER_QUEUE_NAME, { connection });
  const processDailyReminders = createReminderProcessor({
    reminderRepository,
    clock,
    logger,
  });
  const worker = new WorkerClass(
    REMINDER_QUEUE_NAME,
    async (job) => {
      if (job.name === "schedule-daily-reminder") {
        const date = clock.today();
        await queue.add(
          "daily-reminder",
          { date },
          {
            jobId: `daily-reminder-${date}`,
            attempts: 3,
            backoff: { type: "exponential", delay: 5000 },
            removeOnComplete: false,
          },
        );
        return date;
      }

      if (job.name === "daily-reminder") {
        return processDailyReminders();
      }

      throw new Error(`Unknown reminder job: ${job.name}`);
    },
    { connection },
  );

  worker.on("error", (error) => {
    logger.error({ err: error }, "Reminder worker error");
  });
  worker.on("failed", (job, error) => {
    logger.error(
      { err: error, jobId: job?.id, jobName: job?.name },
      "Reminder job failed",
    );
  });

  const schedule = queue.upsertJobScheduler(
    "daily-reminder-scheduler",
    { pattern: REMINDER_CRON_PATTERN, tz: timezone },
    {
      name: "schedule-daily-reminder",
      data: {},
      opts: { removeOnComplete: true },
    },
  );

  return {
    schedule,
    async close() {
      try {
        await worker.close();
      } finally {
        await queue.close();
      }
    },
  };
}
