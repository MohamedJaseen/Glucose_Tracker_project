import "dotenv/config";
import { spawnSync } from "node:child_process";

if (!process.env.TEST_DATABASE_URL) {
  console.info(
    "TEST_DATABASE_URL is unset; PostgreSQL integration tests will be skipped.",
  );
  process.exit(0);
}

const result = spawnSync(
  process.execPath,
  [
    "--import",
    "dotenv/config",
    "../node_modules/node-pg-migrate/bin/node-pg-migrate.js",
    "up",
    "-d",
    "TEST_DATABASE_URL",
    "-m",
    "db/migrations",
  ],
  { stdio: "inherit", env: process.env },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
