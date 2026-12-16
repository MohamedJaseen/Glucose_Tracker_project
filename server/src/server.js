import "dotenv/config";
import { createContainer } from "./container.js";
import { loadEnv } from "./config/env.js";

const config = loadEnv();
const { app, db, logger } = createContainer(config);
const server = app.listen(config.port, () => {
  logger.info({ port: config.port }, "Sweety API listening");
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");

  server.close(async (error) => {
    if (error) logger.error({ err: error }, "HTTP server shutdown failed");
    try {
      await db.close();
      process.exitCode = error ? 1 : 0;
    } catch (closeError) {
      logger.error({ err: closeError }, "Database shutdown failed");
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
