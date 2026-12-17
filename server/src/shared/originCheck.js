import { ForbiddenError } from "./errors.js";

export function originCheck(allowedOrigin) {
  const expectedOrigin = new URL(allowedOrigin).origin;

  return (req, _res, next) => {
    if (req.method === "GET") return next();

    let requestOrigin;
    try {
      requestOrigin = new URL(req.get("origin")).origin;
    } catch {
      return next(new ForbiddenError("Request origin is not allowed."));
    }

    if (requestOrigin !== expectedOrigin) {
      return next(new ForbiddenError("Request origin is not allowed."));
    }

    return next();
  };
}
