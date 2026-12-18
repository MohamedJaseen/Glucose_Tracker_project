export function createAuditRepository({ db }) {
  return {
    async insert({
      userId = null,
      action,
      resourceType,
      resourceId = null,
      ip = null,
      userAgent = null,
      emailHash = null,
    }) {
      await db.query(
        `INSERT INTO audit_logs
          (user_id, action, resource_type, resource_id, ip, user_agent, email_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [userId, action, resourceType, resourceId, ip, userAgent, emailHash],
      );
    },
  };
}
