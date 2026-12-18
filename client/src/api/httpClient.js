export class ApiError extends Error {
  constructor({ code, message, field, status }) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    if (field) this.field = field;
  }
}

function reportExpiredSession(path) {
  if (
    typeof window !== "undefined" &&
    path !== "/api/auth/login" &&
    path !== "/api/auth/register"
  ) {
    window.dispatchEvent(new Event("sweety:session-expired"));
  }
}

export async function requestJson(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (method !== "GET" || body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(path, {
    method,
    credentials: "include",
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const payload = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = payload?.error;
    reportExpiredSession(path);
    throw new ApiError({
      code: error?.code ?? "REQUEST_FAILED",
      message:
        response.status === 429
          ? "Too many attempts, please try again later."
          : response.status === 403
            ? "You do not have permission to do that."
            : response.status === 404
              ? "The requested item was not found."
              : (error?.message ?? "The request could not be completed."),
      field: error?.field,
      status: response.status,
    });
  }

  return payload;
}

export function getJson(path) {
  return requestJson(path);
}
