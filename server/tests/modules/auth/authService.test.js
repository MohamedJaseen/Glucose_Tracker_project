import { describe, expect, it, vi } from "vitest";
import { createAuthService } from "../../../src/modules/auth/authService.js";

function createService({ user, existingUser } = {}) {
  const userRepository = {
    findByEmail: vi.fn().mockResolvedValue(existingUser ?? user ?? null),
    findById: vi.fn().mockResolvedValue(user ?? null),
    create: vi.fn().mockImplementation(async (values) => ({
      id: "user-1",
      name: values.name,
      email: values.email,
      password_hash: values.passwordHash,
      role: "patient",
      created_at: new Date("2026-01-01T00:00:00Z"),
    })),
  };
  const passwordHasher = {
    hash: vi.fn().mockResolvedValue("hashed-password"),
    compare: vi.fn().mockResolvedValue(true),
    compareDummy: vi.fn().mockResolvedValue(true),
  };
  const auditLogger = { log: vi.fn().mockResolvedValue(undefined) };

  return {
    service: createAuthService({
      userRepository,
      passwordHasher,
      auditLogger,
      emailHashSecret: "test-email-hash-secret",
    }),
    userRepository,
    passwordHasher,
    auditLogger,
  };
}

describe("AuthService", () => {
  it("hashes the password and returns no password hash during registration", async () => {
    const { service, userRepository, passwordHasher } = createService();
    const result = await service.register({
      name: "  Sweety Patient ",
      email: "  Patient@Example.com ",
      password: "passphrase",
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith("passphrase");
    expect(userRepository.create).toHaveBeenCalledWith({
      name: "Sweety Patient",
      email: "patient@example.com",
      passwordHash: "hashed-password",
    });
    expect(result).toEqual({
      id: "user-1",
      name: "Sweety Patient",
      email: "patient@example.com",
      role: "patient",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
    expect(result).not.toHaveProperty("password_hash");
  });

  it("TC-004 does a dummy password comparison when the email is unknown", async () => {
    const { service, passwordHasher, auditLogger } = createService();

    await expect(
      service.login({ email: "missing@example.com", password: "passphrase" }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password.",
    });
    expect(passwordHasher.compareDummy).toHaveBeenCalledWith("passphrase");
    expect(passwordHasher.compare).not.toHaveBeenCalled();
    expect(auditLogger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "login.failure",
        resourceType: "authentication",
        emailHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );
  });

  it("compares the password against the stored hash for a known user", async () => {
    const { service, passwordHasher, auditLogger } = createService({
      user: {
        id: "user-1",
        name: "Patient",
        email: "patient@example.com",
        password_hash: "stored-hash",
        role: "patient",
        created_at: new Date("2026-01-01T00:00:00Z"),
      },
    });

    await service.login({
      email: "patient@example.com",
      password: "passphrase",
    });
    expect(passwordHasher.compare).toHaveBeenCalledWith(
      "passphrase",
      "stored-hash",
    );
    expect(passwordHasher.compareDummy).not.toHaveBeenCalled();
    expect(auditLogger.log).not.toHaveBeenCalled();
  });
});
