import { UnauthorizedError } from "../../shared/errors.js";

export function createAuthController({
  authService,
  cookieName,
  cookieOptions,
}) {
  return {
    async register(req, res) {
      const user = await authService.register(req.body);
      return res.status(201).json({ user });
    },

    async login(req, res, next) {
      const user = await authService.login(req.body);

      return req.session.regenerate((error) => {
        if (error) return next(error);

        req.session.userId = user.id;
        return req.session.save((saveError) => {
          if (saveError) return next(saveError);
          return res.status(200).json({ user });
        });
      });
    },

    logout(req, res, next) {
      return req.session.destroy((error) => {
        if (error) return next(error);
        res.clearCookie(cookieName, cookieOptions);
        return res.status(204).end();
      });
    },

    async me(req, res) {
      const user = await authService.getCurrentUser(req.user.id);
      if (!user) throw new UnauthorizedError();
      return res.status(200).json({ user });
    },
  };
}
