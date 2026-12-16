import { createApp } from "./app.js";
import { createDb } from "./infra/db.js";
import { createLogger } from "./shared/logger.js";

export function createContainer(config) {
  const db = createDb(config.databaseUrl);
  const logger = createLogger({ level: config.logLevel });
  const app = createApp({ db, config, logger });

  return { app, db, logger };
}
