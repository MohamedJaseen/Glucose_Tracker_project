import { describe, expect, it, vi } from "vitest";
import { createAuthController } from "../../../src/modules/auth/authController.js";

describe("AuthController login", () => {
  it("TC-005 regenerates and saves the session before returning the user", async () => {
    const user = { id: "user-1", role: "patient" };
    const authService = {
      login: vi.fn().mockResolvedValue(user),
      loginSucceeded: vi.fn().mockResolvedValue(undefined),
    };
    const savedSession = {
      id: "new-session-id",
      save: vi.fn((callback) => callback()),
    };
    const req = {
      body: { email: "patient@example.com", password: "passphrase" },
      ip: "127.0.0.1",
      get: vi.fn(() => "test-agent"),
      session: {
        id: "old-session-id",
        regenerate: vi.fn((callback) => {
          req.session = savedSession;
          callback();
        }),
      },
    };
    const previousSession = req.session;
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    const next = vi.fn();
    const controller = createAuthController({
      authService,
      cookieName: "sweety.sid",
      cookieOptions: {},
    });

    await controller.login(req, response, next);

    expect(authService.login).toHaveBeenCalledWith({
      ...req.body,
      auditContext: {
        ip: "127.0.0.1",
        userAgent: "test-agent",
      },
    });
    expect(authService.loginSucceeded).toHaveBeenCalledWith({
      userId: user.id,
      auditContext: {
        ip: "127.0.0.1",
        userAgent: "test-agent",
      },
    });
    expect(req.session).not.toBe(previousSession);
    expect(savedSession.id).toBe("new-session-id");
    expect(savedSession.id).not.toBe(previousSession.id);
    expect(savedSession.userId).toBe(user.id);
    expect(savedSession.save).toHaveBeenCalledOnce();
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ user });
    expect(next).not.toHaveBeenCalled();
  });
});
