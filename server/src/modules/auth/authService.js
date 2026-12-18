import { ConflictError, UnauthorizedError } from "../../shared/errors.js";
import { createHmac } from "node:crypto";

const INVALID_CREDENTIALS = "Invalid email or password.";

function toPublicUser(user) {
  const { id, name, email, role, created_at: createdAt } = user;
  return { id, name, email, role, createdAt };
}

export function createAuthService({
  userRepository,
  passwordHasher,
  auditLogger = { log: async () => {} },
  emailHashSecret,
}) {
  if (!emailHashSecret) {
    throw new Error("An email hash secret is required.");
  }

  const hashEmail = (email) =>
    createHmac("sha256", emailHashSecret).update(email).digest("hex");

  return {
    async register({ name, email, password }) {
      const normalizedEmail = email.trim().toLowerCase();
      if (await userRepository.findByEmail(normalizedEmail)) {
        throw new ConflictError("An account with this email already exists.");
      }

      const passwordHash = await passwordHasher.hash(password);
      const user = await userRepository.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
      });
      return toPublicUser(user);
    },

    async login({ email, password, auditContext = {} }) {
      const normalizedEmail = email.trim().toLowerCase();
      const user = await userRepository.findByEmail(normalizedEmail);
      if (!user) {
        await passwordHasher.compareDummy(password);
        await auditLogger.log({
          action: "login.failure",
          resourceType: "authentication",
          emailHash: hashEmail(normalizedEmail),
          ip: auditContext.ip,
          userAgent: auditContext.userAgent,
        });
        throw new UnauthorizedError(INVALID_CREDENTIALS);
      }

      if (!(await passwordHasher.compare(password, user.password_hash))) {
        await auditLogger.log({
          action: "login.failure",
          resourceType: "authentication",
          emailHash: hashEmail(normalizedEmail),
          ip: auditContext.ip,
          userAgent: auditContext.userAgent,
        });
        throw new UnauthorizedError(INVALID_CREDENTIALS);
      }

      return toPublicUser(user);
    },

    async loginSucceeded({ userId, auditContext = {} }) {
      await auditLogger.log({
        userId,
        action: "login.success",
        resourceType: "authentication",
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
    },

    async logout({ userId, auditContext = {} }) {
      if (!userId) return;
      await auditLogger.log({
        userId,
        action: "logout",
        resourceType: "authentication",
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
    },

    async getPrincipal(id) {
      const user = await userRepository.findById(id);
      return user ? { id: user.id, role: user.role } : null;
    },

    async getCurrentUser(id) {
      const user = await userRepository.findById(id);
      return user ? toPublicUser(user) : null;
    },
  };
}
