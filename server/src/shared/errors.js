export class AppError extends Error {
  constructor(status, code, message, field) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    if (field) this.field = field;
  }
}

export class ValidationError extends AppError {
  constructor(message, field) {
    super(400, "VALIDATION_ERROR", message, field);
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(401, "UNAUTHORIZED", message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access denied.") {
    super(403, "FORBIDDEN", message);
    this.name = "ForbiddenError";
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message = "Content-Type must be application/json.") {
    super(415, "UNSUPPORTED_MEDIA_TYPE", message);
    this.name = "UnsupportedMediaTypeError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found.") {
    super(404, "NOT_FOUND", message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict.", field) {
    super(409, "CONFLICT", message, field);
    this.name = "ConflictError";
  }
}
