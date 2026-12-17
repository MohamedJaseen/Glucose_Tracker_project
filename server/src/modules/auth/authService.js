import { ConflictError, UnauthorizedError } from "../../shared/errors.js";

const INVALID_CREDENTIALS = "Invalid email or password.";

function toPublicUser(user) {
  const { id, name, email, role, created_at: createdAt } = user;
  return { id, name, email, role, createdAt };
}

export function createAuthService({ userRepository, passwordHasher }) {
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

    async login({ email, password }) {
      const user = await userRepository.findByEmail(email.trim().toLowerCase());
      if (!user) {
        await passwordHasher.compareDummy(password);
        throw new UnauthorizedError(INVALID_CREDENTIALS);
      }

      if (!(await passwordHasher.compare(password, user.password_hash))) {
        throw new UnauthorizedError(INVALID_CREDENTIALS);
      }

      return toPublicUser(user);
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
