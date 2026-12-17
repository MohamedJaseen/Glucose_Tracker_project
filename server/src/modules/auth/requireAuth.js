import { UnauthorizedError } from "../../shared/errors.js";

export function createRequireAuth({ authService }) {
  return async function requireAuth(req, _res, next) {
    if (!req.session?.userId) return next(new UnauthorizedError());

    const user = await authService.getPrincipal(req.session.userId);
    if (!user) return next(new UnauthorizedError());

    req.user = user;
    return next();
  };
}
