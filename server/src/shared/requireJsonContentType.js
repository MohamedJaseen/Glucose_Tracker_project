import { UnsupportedMediaTypeError } from "./errors.js";

export function requireJsonContentType(req, _res, next) {
  const contentType = req
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (req.method === "GET" || contentType === "application/json") {
    return next();
  }
  return next(new UnsupportedMediaTypeError());
}
