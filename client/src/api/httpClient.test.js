import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, requestJson } from "./httpClient.js";

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestJson security handling", () => {
  it("uses JSON content type for empty non-GET requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
    });
    vi.stubGlobal("fetch", fetchMock);

    await requestJson("/api/auth/logout", { method: "POST" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      }),
    );
  });

  it("normalizes rate-limit errors and preserves conflict field details", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse(429, {
            error: { code: "RATE_LIMITED", message: "Too many requests." },
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse(409, {
            error: {
              code: "CONFLICT",
              message: "Slot is already used.",
              field: "slot",
            },
          }),
        ),
    );

    await expect(
      requestJson("/api/auth/login", { method: "POST", body: {} }),
    ).rejects.toMatchObject({
      status: 429,
      message: "Too many attempts, please try again later.",
    });
    await expect(
      requestJson("/api/readings", { method: "POST", body: {} }),
    ).rejects.toMatchObject({
      status: 409,
      message: "Slot is already used.",
      field: "slot",
    });
  });

  it("announces expired sessions but not incorrect credentials on login", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(401, {
        error: { code: "UNAUTHORIZED", message: "Authentication required." },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const listener = vi.fn();
    window.addEventListener("sweety:session-expired", listener);

    await expect(requestJson("/api/auth/me")).rejects.toBeInstanceOf(ApiError);
    await expect(
      requestJson("/api/auth/login", { method: "POST", body: {} }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("sweety:session-expired", listener);
  });
});
