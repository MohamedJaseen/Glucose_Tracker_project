import { NotFoundError, ValidationError } from "../../shared/errors.js";

export function createAccountService({
  accountRepository,
  userRepository,
  passwordHasher,
  auditLogger = { log: async () => {} },
}) {
  return {
    async exportData({ userId, auditContext = {} }) {
      const data = await accountRepository.exportUserData(userId);
      if (!data) throw new NotFoundError();

      await auditLogger.log({
        userId,
        action: "data.exported",
        resourceType: "account",
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
      return data;
    },

    async deleteAccount({ userId, currentPassword, auditContext = {} }) {
      const user = await userRepository.findById(userId);
      if (!user) throw new NotFoundError();
      if (
        !(await passwordHasher.compare(currentPassword, user.password_hash))
      ) {
        throw new ValidationError(
          "Current password is incorrect.",
          "currentPassword",
        );
      }

      if (!(await accountRepository.deleteAccount(userId))) {
        throw new NotFoundError();
      }

      await auditLogger.log({
        userId,
        action: "account.deleted",
        resourceType: "account",
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
    },
  };
}
