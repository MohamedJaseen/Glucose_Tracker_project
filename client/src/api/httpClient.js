export class ApiError extends Error {
  constructor({ code, message, field }) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    if (field) this.field = field;
  }
}

export async function getJson(path) {
  const response = await fetch(path, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json();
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
