import { describe, expect, it, vi } from "vitest";
import { createAuditLogger } from "../../src/infra/auditLogger.js";

describe("AuditLogger", () => {
  it("writes only the approved event fields", async () => {
    const auditRepository = { insert: vi.fn().mockResolvedValue(undefined) };
    const logger = { warn: vi.fn() };
    const auditLogger = createAuditLogger({ auditRepository, logger });

    await auditLogger.log({
      userId: "user-1",
      action: "reading.created",
      resourceType: "reading",
      resourceId: "reading-1",
      ip: "127.0.0.1",
      userAgent: "test",
      emailHash: null,
      password: "secret",
      token: "secret-token",
      glucoseValue: 500,
      requestBody: { value: 500 },
    });

    expect(auditRepository.insert).toHaveBeenCalledWith({
      userId: "user-1",
      action: "reading.created",
      resourceType: "reading",
      resourceId: "reading-1",
      ip: "127.0.0.1",
      userAgent: "test",
      emailHash: null,
    });
  });

  it("logs failed writes as warnings and does not throw", async () => {
    const failure = new Error("audit database unavailable");
    const auditRepository = { insert: vi.fn().mockRejectedValue(failure) };
    const logger = { warn: vi.fn() };
    const auditLogger = createAuditLogger({ auditRepository, logger });

    await expect(
      auditLogger.log({
        action: "login.failure",
        resourceType: "authentication",
        emailHash: "a".repeat(64),
      }),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      { err: failure, action: "login.failure" },
      "Audit log write failed",
    );
  });
});
