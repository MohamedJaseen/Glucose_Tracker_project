export class NullReportCache {
  async get() {
    return { version: "0", report: null };
  }

  async set() {}

  async invalidate() {}

  async close() {}
}
