export function createAccountController({
  accountService,
  cookieName,
  cookieOptions,
}) {
  return {
    async exportData(req, res) {
      const data = await accountService.exportData({
        userId: req.user.id,
        auditContext: {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        },
      });
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="sweety-data.json"',
      );
      return res.status(200).json(data);
    },

    async deleteAccount(req, res) {
      await accountService.deleteAccount({
        userId: req.user.id,
        currentPassword: req.body.currentPassword,
        auditContext: {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        },
      });
      req.session = null;
      res.clearCookie(cookieName, cookieOptions);
      return res.status(204).end();
    },
  };
}
