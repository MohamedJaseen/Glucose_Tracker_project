import { createClient } from "redis";

const READ_REPORT_SCRIPT = `
  local version = redis.call('GET', KEYS[1]) or '0'
  local reportKey = ARGV[1] .. version .. ':' .. ARGV[2]
  return {version, redis.call('GET', reportKey) or ''}
`;

const WRITE_REPORT_SCRIPT = `
  local version = redis.call('GET', KEYS[1]) or '0'
  if version ~= ARGV[1] then return 0 end
  redis.call('SET', ARGV[2], ARGV[3], 'EX', ARGV[4])
  return 1
`;

function versionKey(userId) {
  return `reports:ver:${userId}`;
}

function reportKey(userId, version, date) {
  return `reports:${userId}:v${version}:${date}`;
}

export class RedisReportCache {
  constructor({ url, ttlSeconds, logger }) {
    this.ttlSeconds = ttlSeconds;
    this.logger = logger;
    this.client = createClient({
      url,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 1000,
        reconnectStrategy: (retries) =>
          retries < 2 ? Math.min(retries * 100, 500) : false,
      },
    });
    this.connectionPromise = null;
    this.client.on("error", (error) => {
      this.logger.warn({ err: error }, "Redis report cache connection error");
    });
  }

  async ensureConnected() {
    if (this.client.isReady) return;
    if (this.connectionPromise) {
      await this.connectionPromise;
      return;
    }
    if (this.client.isOpen) {
      throw new Error("Redis report cache is not ready.");
    }

    const connection = this.client.connect();
    this.connectionPromise = connection;
    try {
      await connection;
    } finally {
      if (this.connectionPromise === connection) {
        this.connectionPromise = null;
      }
    }
  }

  async get(userId, date) {
    await this.ensureConnected();
    const [version, serialized] = await this.client.eval(READ_REPORT_SCRIPT, {
      keys: [versionKey(userId)],
      arguments: [`reports:${userId}:v`, date],
    });
    return {
      version,
      report: serialized ? JSON.parse(serialized) : null,
    };
  }

  async set(userId, date, report, expectedVersion) {
    await this.ensureConnected();
    await this.client.eval(WRITE_REPORT_SCRIPT, {
      keys: [versionKey(userId)],
      arguments: [
        String(expectedVersion),
        reportKey(userId, expectedVersion, date),
        JSON.stringify(report),
        String(this.ttlSeconds),
      ],
    });
  }

  async invalidate(userId) {
    await this.ensureConnected();
    await this.client.incr(versionKey(userId));
  }

  async close() {
    if (!this.client.isOpen) return;
    if (!this.client.isReady) {
      this.client.destroy();
      return;
    }

    try {
      await this.client.quit();
    } catch (error) {
      this.logger.warn({ err: error }, "Redis report cache shutdown failed");
      this.client.destroy();
    }
  }
}
