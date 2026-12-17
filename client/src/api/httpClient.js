export class ApiError extends Error {
  constructor({ code, message, field }) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    if (field) this.field = field;
  }
}

export async function requestJson(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(path, {
    method,
    credentials: "include",
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const payload = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError({
      code: error?.code ?? "REQUEST_FAILED",
      message: error?.message ?? "The request could not be completed.",
      field: error?.field,
    });
  }

  return payload;
}

export function getJson(path) {
  return requestJson(path);
}
