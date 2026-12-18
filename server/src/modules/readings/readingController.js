export function createReadingController({ readingService }) {
  return {
    async create(req, res) {
      const reading = await readingService.create({
        ...req.body,
        userId: req.user.id,
        auditContext: {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        },
      });
      return res.status(201).json({ reading });
    },

    async update(req, res) {
      const reading = await readingService.update({
        ...req.body,
        id: req.params.id,
        userId: req.user.id,
        auditContext: {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        },
      });
      return res.status(200).json({ reading });
    },

    async delete(req, res) {
      await readingService.delete({
        id: req.params.id,
        userId: req.user.id,
        auditContext: {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        },
      });
      return res.status(204).end();
    },

    async list(req, res) {
      const result = await readingService.list({
        userId: req.user.id,
        date: req.query.date,
        page: req.query.page === undefined ? 1 : Number(req.query.page),
        limit: req.query.limit === undefined ? 20 : Number(req.query.limit),
      });
      if (req.query.date !== undefined) {
        return res.status(200).json({ readings: result });
      }
      return res.status(200).json(result);
    },
  };
}
