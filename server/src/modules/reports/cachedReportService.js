export function createCachedReportService({
  reportService,
  reportCache,
  clock,
  logger,
}) {
  function warn(error, userId, operation) {
    logger.warn(
      { err: error, userId, operation },
      "Report cache unavailable; using the database",
    );
  }

  return {
    async getReport({ userId, date: requestedDate }) {
      const date = requestedDate ?? clock.today();
      let cached;

      try {
        cached = await reportCache.get(userId, date);
      } catch (error) {
        warn(error, userId, "read");
      }

      if (cached?.report !== null && cached?.report !== undefined) {
        return cached.report;
      }

      const report = await reportService.getReport({ userId, date });
      if (cached?.version !== undefined) {
        try {
          await reportCache.set(userId, date, report, cached.version);
        } catch (error) {
          warn(error, userId, "write");
        }
      }

      return report;
    },

    getTrend(parameters) {
      return reportService.getTrend(parameters);
    },

    async onReadingChange(userId) {
      try {
        await reportCache.invalidate(userId);
      } catch (error) {
        warn(error, userId, "invalidate");
      }
    },
  };
}
