import "dotenv/config";
import { pathToFileURL } from "node:url";
import { loadEnv } from "./config/env.js";
import { createDb } from "./infra/db.js";
import { createClock } from "./infra/clock.js";
import { createReminderQueueWorker } from "./infra/reminderQueue.js";
import { createReminderRepository } from "./modules/reminders/reminderRepository.js";
import { createLogger } from "./shared/logger.js";

export async function startReminderWorker(config) {
  if (!config.redisUrl) {
    throw new Error("REDIS_URL is required to start the reminder worker.");
  }

  const db = createDb(config.databaseUrl);
  const logger = createLogger({ level: config.logLevel });
  const clock = createClock({ timezone: config.appTimezone });
  const reminderRepository = createReminderRepository({ db });
  const reminderWorker = createReminderQueueWorker({
    redisUrl: config.redisUrl,
    timezone: config.appTimezone,
    reminderRepository,
    clock,
    logger,
  });
  async function close() {
    try {
      await reminderWorker.close();
    } finally {
      await db.close();
    }
  }

  try {
    await reminderWorker.schedule;
  } catch (error) {
    await close();
    throw error;
  }

  return {
    logger,
    timezone: config.appTimezone,
    close,
  };
}

async function main() {
  const runtime = await startReminderWorker(loadEnv());
  runtime.logger.info(
    { timezone: runtime.timezone },
    "Daily reminder worker started",
  );

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    runtime.logger.info({ signal }, "Shutting down reminder worker");
    try {
      await runtime.close();
      process.exitCode = 0;
    } catch (error) {
      runtime.logger.error({ err: error }, "Reminder worker shutdown failed");
      process.exitCode = 1;
    }
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error("Reminder worker failed to start.", error);
    process.exitCode = 1;
  });
}
