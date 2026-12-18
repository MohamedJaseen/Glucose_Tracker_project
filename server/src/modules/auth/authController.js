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
      const auditContext = {
        ip: req.ip,
        userAgent: req.get("user-agent"),
      };
      const user = await authService.login({
        ...req.body,
        auditContext,
      });

      return req.session.regenerate((error) => {
        if (error) return next(error);

        req.session.userId = user.id;
        return req.session.save((saveError) => {
          if (saveError) return next(saveError);
          return authService
            .loginSucceeded({ userId: user.id, auditContext })
            .then(() => res.status(200).json({ user }))
            .catch(next);
        });
      });
    },

    logout(req, res, next) {
      const userId = req.session.userId;
      return req.session.destroy((error) => {
        if (error) return next(error);
        return authService
          .logout({
            userId,
            auditContext: {
              ip: req.ip,
              userAgent: req.get("user-agent"),
            },
          })
          .then(() => {
            res.clearCookie(cookieName, cookieOptions);
            return res.status(204).end();
          })
          .catch(next);
      });
    },

    async me(req, res) {
      const user = await authService.getCurrentUser(req.user.id);
      if (!user) throw new UnauthorizedError();
      return res.status(200).json({ user });
    },
  };
}
