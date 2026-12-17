import { describe, expect, it, vi } from "vitest";
import { createCachedReportService } from "../../../src/modules/reports/cachedReportService.js";
import { createReadingService } from "../../../src/modules/readings/readingService.js";

const userId = "70bb4b92-a59e-4e31-b194-a370355ed3fc";
const readingId = "20bb4b92-a59e-4e31-b194-a370355ed3fc";
const date = "2026-10-15";
const report = { date, daily: { count: 1 } };

function createMemoryCache() {
  const values = new Map();
  const versions = new Map();
  const keyFor = (id, reportDate) =>
    `reports:${id}:v${versions.get(id) ?? 0}:${reportDate}`;

  return {
    values,
    versions,
    get: vi.fn(async (id, reportDate) => ({
      version: String(versions.get(id) ?? 0),
      report: values.get(keyFor(id, reportDate)) ?? null,
    })),
    set: vi.fn(async (id, reportDate, value, expectedVersion) => {
      if (String(versions.get(id) ?? 0) === expectedVersion) {
        values.set(`reports:${id}:v${expectedVersion}:${reportDate}`, value);
      }
    }),
    invalidate: vi.fn(async (id) => {
      versions.set(id, (versions.get(id) ?? 0) + 1);
    }),
    close: vi.fn(),
  };
}

function createFixture({
  cache = createMemoryCache(),
  logger = { warn: vi.fn() },
} = {}) {
  const reportService = {
    getReport: vi.fn().mockResolvedValue(report),
    getTrend: vi.fn().mockResolvedValue({ month: "2026-10", readings: [] }),
  };
  const clock = { today: vi.fn(() => date) };
  const service = createCachedReportService({
    reportService,
    reportCache: cache,
    clock,
    logger,
  });

  return { service, reportService, reportCache: cache, clock, logger };
}

describe("CachedReportService", () => {
  it("loads on a cache miss, writes the result, then serves a cache hit", async () => {
    const { service, reportService, reportCache } = createFixture();

    await expect(service.getReport({ userId, date })).resolves.toEqual(report);
    await expect(service.getReport({ userId, date })).resolves.toEqual(report);

    expect(reportService.getReport).toHaveBeenCalledTimes(1);
    expect(reportCache.get).toHaveBeenNthCalledWith(1, userId, date);
    expect(reportCache.set).toHaveBeenCalledWith(userId, date, report, "0");
  });

  it("defaults the cache key date from the clock", async () => {
    const { service, reportService, reportCache, clock } = createFixture();

    await service.getReport({ userId });

    expect(clock.today).toHaveBeenCalledOnce();
    expect(reportCache.get).toHaveBeenCalledWith(userId, date);
    expect(reportService.getReport).toHaveBeenCalledWith({ userId, date });
  });

  it("does not cache an in-flight report under a newer version", async () => {
    const { service, reportService, reportCache } = createFixture();
    let resolveReport;
    let reportStarted;
    const reportStartedPromise = new Promise((resolve) => {
      reportStarted = resolve;
    });
    reportService.getReport.mockImplementationOnce(() => {
      reportStarted();
      return new Promise((resolve) => {
        resolveReport = resolve;
      });
    });

    const pendingReport = service.getReport({ userId, date });
    await reportStartedPromise;
    await reportCache.invalidate(userId);
    resolveReport(report);

    await expect(pendingReport).resolves.toEqual(report);
    await service.getReport({ userId, date });

    expect(reportService.getReport).toHaveBeenCalledTimes(2);
    expect(reportCache.set).toHaveBeenNthCalledWith(
      1,
      userId,
      date,
      report,
      "0",
    );
    expect(reportCache.values.has(`reports:${userId}:v1:${date}`)).toBe(true);
    expect(reportCache.values.get(`reports:${userId}:v1:${date}`)).toEqual(
      report,
    );
  });

  it("invalidates cached versions after successful reading mutations", async () => {
    const {
      service: cachedReports,
      reportCache,
      reportService,
    } = createFixture();
    const transaction = {
      countForDay: vi.fn().mockResolvedValue(0),
      hasSlot: vi.fn().mockResolvedValue(false),
      findOwnedForUpdate: vi.fn().mockResolvedValue({ id: readingId }),
      create: vi.fn().mockResolvedValue({ id: readingId }),
      updateOwned: vi.fn().mockResolvedValue({ id: readingId }),
    };
    const readingRepository = {
      withDayLock: vi.fn((_options, work) => work(transaction)),
      deleteOwned: vi.fn().mockResolvedValue(true),
    };
    const readingService = createReadingService({
      readingRepository,
      clock: { today: () => "2026-10-15" },
      onChange: cachedReports.onReadingChange,
    });
    const input = {
      userId,
      reading_date: date,
      slot: "after_lunch",
      value: 110,
    };

    await cachedReports.getReport({ userId, date });
    await readingService.create(input);
    await cachedReports.getReport({ userId, date });
    await readingService.update({ ...input, id: readingId });
    await cachedReports.getReport({ userId, date });
    await readingService.delete({ id: readingId, userId });
    await cachedReports.getReport({ userId, date });

    expect(reportCache.invalidate).toHaveBeenCalledTimes(3);
    expect(reportCache.invalidate).toHaveBeenNthCalledWith(1, userId);
    expect(reportCache.invalidate).toHaveBeenNthCalledWith(2, userId);
    expect(reportCache.invalidate).toHaveBeenNthCalledWith(3, userId);
    expect(reportCache.versions.get(userId)).toBe(3);
    expect(reportService.getReport).toHaveBeenCalledTimes(4);
  });

  it("falls back to the report service and warns if the cache read fails", async () => {
    const reportCache = {
      get: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
      set: vi.fn(),
      invalidate: vi.fn(),
      close: vi.fn(),
    };
    const logger = { warn: vi.fn() };
    const { service, reportService } = createFixture({
      cache: reportCache,
      logger,
    });

    await expect(service.getReport({ userId, date })).resolves.toEqual(report);

    expect(reportService.getReport).toHaveBeenCalledOnce();
    expect(reportCache.set).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ operation: "read", userId }),
      expect.any(String),
    );
  });

  it("returns the report and warns if caching the database result fails", async () => {
    const reportCache = {
      get: vi.fn().mockResolvedValue({ version: "0", report: null }),
      set: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
      invalidate: vi.fn(),
      close: vi.fn(),
    };
    const logger = { warn: vi.fn() };
    const { service, reportService } = createFixture({
      cache: reportCache,
      logger,
    });

    await expect(service.getReport({ userId, date })).resolves.toEqual(report);

    expect(reportService.getReport).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ operation: "write", userId }),
      expect.any(String),
    );
  });

  it("does not fail a reading write if cache invalidation fails", async () => {
    const { service } = createFixture({
      cache: {
        get: vi.fn(),
        set: vi.fn(),
        invalidate: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
        close: vi.fn(),
      },
    });

    await expect(service.onReadingChange(userId)).resolves.toBeUndefined();
  });
});
