export function createAuditLogger({ auditRepository, logger }) {
  return {
    async log(event) {
      const record = {
        userId: event.userId ?? null,
        action: event.action,
        resourceType: event.resourceType,
        resourceId: event.resourceId ?? null,
        ip: event.ip ?? null,
        userAgent: event.userAgent ?? null,
        emailHash: event.emailHash ?? null,
      };

      try {
        await auditRepository.insert(record);
      } catch (error) {
        logger.warn(
          { err: error, action: record.action },
          "Audit log write failed",
        );
      }
    },
  };
}
